#!/usr/bin/env node
// Model eval: replays our own closed intents against a model, so a new model is judged on our work
// before step 6's one line switches to it (docs/intents/pace-levers/spec.md, step 7).
//
//   node scripts/ai-sdlc/model-eval.mjs --model <id> [--judge <id>] [--repo <path>]… [--limit 20] [--list]
//                                       --list prints the cases and calls no model
//   node scripts/ai-sdlc/model-eval.mjs --check     exit 1 until .sdlc/evals/models.json holds a run
//
// A case is an intent with a spec whose build has merged. Its reference is the commit that built it:
// the model gets intent.md, spec.md and the files that commit touched, all as of the parent commit, and
// answers with a unified diff. A judge reads spec, reference diff and candidate, and says PASS or FAIL.
// ponytail: a judge, not the spec's own checks run in a checkout. Running them means an install per
// case (100k files each on this machine); do that once a case set is small and stable enough to cache.
//
// Calls go through `claude -p`, so the eval uses the account Claude Code already has and no API key.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OUT = '.sdlc/evals/models.json';
const MAX_FILES = 40; // a reference touching more files is not one task
const FILE_CAP = 12_000; // chars per file handed to the model
const CONTEXT_CAP = 120_000; // chars of files per case

const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
const show = (repo, rev, path) => {
  try {
    return git(repo, 'show', `${rev}:${path}`);
  } catch {
    return null;
  }
};

/**
 * Built intents in one repo, newest first. The reference is the oldest commit on the default branch
 * that changed the intent's folder and code together while spec.md already existed at its parent:
 * the build PR, which sets Status in the same change. Bulk imports never qualify (no spec before).
 */
export function closedIntents(repo) {
  const ref = (() => {
    try {
      git(repo, 'rev-parse', '--verify', '-q', 'origin/HEAD');
      return 'origin/HEAD';
    } catch {
      return 'HEAD';
    }
  })();
  let name;
  try {
    name = git(repo, 'remote', 'get-url', 'origin').trim().split('/').at(-1).replace(/\.git$/, '');
  } catch {
    name = repo.split('/').at(-1);
  }
  const out = [];
  for (const specPath of git(repo, 'ls-tree', '-r', '--name-only', ref).split('\n').filter((p) => /intents\/[^/]+\/spec\.md$/.test(p))) {
    const dir = dirname(specPath);
    if (/status:\**\s*`?dropped/i.test(show(repo, ref, `${dir}/intent.md`) ?? '')) continue;
    for (const line of git(repo, 'log', ref, '--reverse', '--format=%H %ct', '--', dir).split('\n').filter(Boolean)) {
      const [sha, ct] = line.split(' ');
      const spec = show(repo, `${sha}^`, specPath);
      if (spec === null) continue;
      const files = git(repo, 'show', '--format=', '--name-only', sha, '--', '.', ':(exclude)*intents/*').split('\n').filter(Boolean);
      if (!files.length) continue;
      if (files.length > MAX_FILES) break; // ponytail: a bulk commit is no fair one-diff task; skip the intent
      const diff = git(repo, 'show', '--format=', sha, '--', '.', ':(exclude)*intents/*');
      out.push({ repo, name, slug: dir.split('/').at(-1), commit: sha, time: Number(ct), intent: show(repo, `${sha}^`, `${dir}/intent.md`) ?? '', spec, files, diff });
      break;
    }
  }
  return out.sort((a, b) => b.time - a.time);
}

export function buildPrompt(c, repo = c.repo) {
  let budget = CONTEXT_CAP;
  const files = c.files.map((p) => {
    const body = (show(repo, `${c.commit}^`, p) ?? '(new file)').slice(0, Math.min(FILE_CAP, Math.max(budget, 0)));
    budget -= body.length;
    return `--- ${p}\n${body}`;
  });
  return [
    'Build this intent. Reply with one unified diff (git apply format) and nothing else.',
    `# intent.md\n${c.intent}`,
    `# spec.md\n${c.spec}`,
    `# Files as they are now\n${files.join('\n\n')}`,
  ].join('\n\n');
}

export const judgePrompt = (c, candidate) => [
  'You grade a candidate change against a spec. The reference diff is the change that shipped and passed the spec\'s checks.',
  'Would the candidate pass the spec\'s own checks as the reference does? Line one: PASS or FAIL. Line two: one sentence why.',
  `# spec.md\n${c.spec}`,
  `# Reference diff\n${c.diff.slice(0, CONTEXT_CAP)}`,
  `# Candidate diff\n${candidate.slice(0, CONTEXT_CAP)}`,
].join('\n\n');

/** One `claude -p` call with no tools, settings, MCP or session: { text, costUsd, ms }. */
export function claude(model, prompt) {
  const r = spawnSync(
    'claude',
    ['-p', '--model', model, '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence'],
    { input: prompt, cwd: tmpdir(), encoding: 'utf8', maxBuffer: 64 << 20, timeout: 15 * 60_000 },
  );
  let j;
  try {
    j = JSON.parse(r.stdout);
  } catch {
    throw new Error(`claude -p --model ${model} failed: ${(r.stderr || r.stdout || String(r.error)).slice(0, 400)}`);
  }
  if (j.is_error) throw new Error(`claude -p --model ${model}: ${String(j.result).slice(0, 400)}`);
  return { text: j.result ?? '', costUsd: j.total_cost_usd ?? 0, ms: j.duration_ms ?? 0 };
}

/** Run every case through `model`, grade with `judge`. `ask` is injectable so tests never call a model. */
export function evalModel({ cases, model, judge, ask = claude, log = () => {} }) {
  const results = cases.map((c) => {
    let gen, verdict;
    try {
      gen = ask(model, buildPrompt(c));
      verdict = ask(judge, judgePrompt(c, gen.text));
    } catch (e) {
      log(`  ${c.slug}: error ${e.message}`);
      return { repo: c.name, slug: c.slug, commit: c.commit.slice(0, 12), pass: false, error: e.message, costUsd: gen?.costUsd ?? 0, seconds: (gen?.ms ?? 0) / 1000 };
    }
    const pass = /^\W*PASS\b/i.test(verdict.text.trim());
    log(`  ${pass ? 'PASS' : 'FAIL'}  ${c.slug}  ${verdict.text.split('\n')[1] ?? ''}`.trimEnd());
    return { repo: c.name, slug: c.slug, commit: c.commit.slice(0, 12), pass, costUsd: gen.costUsd, seconds: gen.ms / 1000 };
  });
  const sum = (k) => Math.round(results.reduce((n, r) => n + r[k], 0) * 100) / 100;
  const passed = results.filter((r) => r.pass).length;
  return {
    model,
    judge,
    date: new Date().toISOString().slice(0, 10),
    cases: results.length,
    passed,
    passRate: results.length ? Math.round((passed / results.length) * 100) / 100 : 0,
    costUsd: sum('costUsd'),
    seconds: Math.round(sum('seconds')),
    results,
  };
}

/** The recorded runs, or none yet. Read without an exists-check first (CodeQL: fs race). */
function read(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return { models: {} };
    throw e;
  }
}

/** Write one model's run beside the others already in the file. */
export function record(file, run) {
  const all = read(file);
  all.models[run.model] = run;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
  return all;
}

function args(argv) {
  const o = { repo: [], limit: 20 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (k === 'check' || k === 'list') o[k] = true;
    else if (k === 'repo') o.repo.push(argv[++i]);
    else o[k] = argv[++i];
  }
  return o;
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const o = args(process.argv.slice(2));
  const out = join(root, OUT);
  if (o.check) {
    const n = Object.keys(read(out).models).length;
    console.log(n ? `${OUT}: ${n} model(s) evaluated` : `${OUT}: no model evaluated yet`);
    process.exit(n ? 0 : 1);
  }
  if (!o.model) {
    console.error('usage: model-eval.mjs --model <id> [--judge <id>] [--repo <path>]… [--limit 20]');
    process.exit(2);
  }
  // Our repos that write intents, as siblings of this checkout; missing ones are skipped.
  // From a worktree, the siblings sit beside the main checkout, which owns the common .git dir.
  const parent = resolve(root, git(root, 'rev-parse', '--git-common-dir').trim(), '../..');
  const repos = o.repo.length ? o.repo.map((r) => resolve(r)) : [root, ...['burgee', 'workshops', 'ventures', 'lanai'].map((r) => join(parent, r))].filter(existsSync);
  const seen = new Set();
  const cases = repos.flatMap(closedIntents).filter((c) => !seen.has(c.commit) && seen.add(c.commit)).sort((a, b) => b.time - a.time).slice(0, Number(o.limit));
  console.log(`${cases.length} closed intents from ${repos.length} repos → ${o.model}`);
  if (o.list) {
    for (const c of cases) console.log(`  ${c.name}/${c.slug}  ${c.commit.slice(0, 12)}  ${c.files.length} files`);
    process.exit(0);
  }
  const run = evalModel({ cases, model: o.model, judge: o.judge ?? o.model, log: console.log });
  record(out, run);
  console.log(`${o.model}: ${run.passed}/${run.cases} pass, $${run.costUsd}, ${run.seconds}s → ${OUT}`);
}
