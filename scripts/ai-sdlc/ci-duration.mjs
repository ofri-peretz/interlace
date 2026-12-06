#!/usr/bin/env node
// CI-duration control band (docs/ai-sdlc/FAST-CI.md): the presubmit wall clock of each repo's last
// N PR commits, read through `gh api`, never a local tree.
//
// Clock: from the first check run that started (skipped and cancelled ones excluded; first attempts only) to the last *required*
// check ending. Required means the default branch's ruleset `required_status_checks`; a repo with
// none counts every check run. Graded on p90 against .sdlc/bands/ci-duration.json.
//
//   node scripts/ai-sdlc/ci-duration.mjs                    # markdown table
//   node scripts/ai-sdlc/ci-duration.mjs --json
//   node scripts/ai-sdlc/ci-duration.mjs --check            # exit 1 if any repo's p90 is over budget
//   node scripts/ai-sdlc/ci-duration.mjs --issues           # open/update/close one issue per repo (CI)
//   node scripts/ai-sdlc/ci-duration.mjs --fixture <file>   # read samples from a file instead of gh
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { REPOS, slug } from './audit.mjs';

const BAND = new URL('../../.sdlc/bands/ci-duration.json', import.meta.url);
export const band = () => JSON.parse(readFileSync(BAND, 'utf8'));

// Pure: seconds from the first started check to the last required one ending, or null when a
// required check has not completed (the commit is still running, or was cancelled before it).
export function wallClock(runs, required = []) {
  // First attempt of each check only: a re-run hours later would otherwise stretch the clock.
  const first = new Map();
  for (const r of runs.filter((r) => r.started_at && r.conclusion && !['skipped', 'neutral', 'cancelled'].includes(r.conclusion))) {
    if (!first.has(r.name) || r.started_at < first.get(r.name).started_at) first.set(r.name, r);
  }
  const ran = [...first.values()];
  const req = required.length ? ran.filter((r) => required.includes(r.name)) : ran;
  if (!req.length || req.some((r) => !r.completed_at)) return null;
  const start = Math.min(...ran.map((r) => Date.parse(r.started_at)));
  const end = Math.max(...req.map((r) => Date.parse(r.completed_at)));
  return Math.round((end - start) / 1000);
}

// Nearest-rank percentile.
export function percentile(xs, p) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)];
}

export function grade(seconds, { budgetMinutes, ceilingMinutes }) {
  if (seconds == null) return 'no data';
  if (seconds > ceilingMinutes * 60) return 'incident';
  if (seconds > budgetMinutes * 60) return 'over budget';
  return 'on target';
}

export function summarize(repo, samples, b = band()) {
  const p50 = percentile(samples, 50), p90 = percentile(samples, 90);
  return { repo, n: samples.length, p50, p90, status: grade(p90, b) };
}

const gh = (args) => {
  try { return JSON.parse(execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 64 * 2 ** 20, stdio: ['ignore', 'pipe', 'ignore'] })); }
  catch { return null; } // ponytail: a private repo the token cannot read reports "no data"
};

function measure(repo, n) {
  const s = slug(repo);
  const branch = gh([`repos/${s}`])?.default_branch;
  if (!branch) return [];
  const required = (gh([`repos/${s}/rules/branches/${branch}`]) ?? [])
    .filter((r) => r.type === 'required_status_checks')
    .flatMap((r) => r.parameters.required_status_checks.map((c) => c.context));
  const shas = [...new Set((gh([`repos/${s}/actions/runs?event=pull_request&status=completed&per_page=100`])?.workflow_runs ?? []).map((r) => r.head_sha))];
  const out = [];
  for (const sha of shas) {
    if (out.length >= n) break;
    const t = wallClock(gh([`repos/${s}/commits/${sha}/check-runs?per_page=100&filter=all`])?.check_runs ?? [], required);
    if (t != null) out.push(t);
  }
  return out;
}

const mmss = (t) => (t == null ? '—' : `${Math.floor(t / 60)}m${String(t % 60).padStart(2, '0')}s`);
export const toMarkdown = (rows) => [
  '| repo | PR commits | p50 | p90 | status |',
  '| :-- | --: | --: | --: | :-- |',
  ...rows.map((r) => `| ${r.repo} | ${r.n} | ${mmss(r.p50)} | ${mmss(r.p90)} | ${r.status} |`),
].join('\n');

export const issueTitle = (repo) => `CI duration: ${repo} presubmit over budget`;
export function issueBody(r, b, runUrl) {
  const incident = r.status === 'incident';
  return [
    incident ? `**Maintain-stage incident**: p90 is past the ${b.ceilingMinutes}-minute ceiling. Over ${b.ceilingMinutes} minutes needs Ofri's written agreement and a decision record; without one, this is the next thing to fix.\n` : '',
    `# Intent: bring ${r.repo} presubmit under ${b.budgetMinutes} minutes`,
    '',
    `The CI-duration band measured ${r.repo}'s last ${r.n} PR commits: p50 ${mmss(r.p50)}, p90 ${mmss(r.p90)} (budget ${b.budgetMinutes} min, ceiling ${b.ceilingMinutes} min).`,
    'The clock runs from the first check starting to the last required check ending.',
    '',
    'Climb the ladder in docs/ai-sdlc/FAST-CI.md ("When a check is over budget") and stop at the first rung that brings p90 under budget. Do not raise the band to close this.',
    runUrl ? `\nRun: ${runUrl}` : '',
  ].join('\n');
}

function fileIssues(rows, b) {
  const sh = (args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
  const runUrl = process.env.GITHUB_RUN_ID && `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
  for (const r of rows) {
    const title = issueTitle(r.repo);
    const open = sh(['issue', 'list', '--state', 'open', '--search', `in:title "${title}"`, '--json', 'number,title', '-q', `.[] | select(.title == "${title}") | .number`]).split('\n')[0];
    if (r.status === 'over budget' || r.status === 'incident') {
      const body = issueBody(r, b, runUrl);
      if (open) sh(['issue', 'comment', open, '--body', body]);
      else sh(['issue', 'create', '--title', title, '--label', 'post-submit', '--body', body]);
    } else if (open && r.status === 'on target') {
      sh(['issue', 'close', open, '--comment', `Back on target: p90 ${mmss(r.p90)}.${runUrl ? ` ${runUrl}` : ''}`]);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
  const b = band();
  const fixture = arg('--fixture') && JSON.parse(readFileSync(arg('--fixture'), 'utf8'));
  const rows = fixture
    ? Object.entries(fixture).map(([repo, { required, commits }]) => summarize(repo, commits.map((c) => wallClock(c, required)).filter((t) => t != null), b))
    : REPOS.map((repo) => summarize(repo, measure(repo, b.samples), b));
  console.log(process.argv.includes('--json') ? JSON.stringify(rows, null, 2) : toMarkdown(rows));
  if (process.argv.includes('--issues')) fileIssues(rows, b);
  const over = rows.filter((r) => r.status === 'over budget' || r.status === 'incident');
  for (const r of over) console.error(`${r.status === 'incident' ? 'INCIDENT' : 'OVER BUDGET'} ${r.repo}: p90 ${mmss(r.p90)}`);
  if (process.argv.includes('--check') && over.length) process.exit(1);
}
