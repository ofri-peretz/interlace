#!/usr/bin/env node
// Benchmark runner for typescript.benchmarks.ofriperetz.dev. Stdlib only.
//
//   node run.mjs --validate
//   node run.mjs --install                                   # pinned tools into .tools/
//   node run.mjs --category typecheck --corpus burgee --dir <checkout> --parity
//   node run.mjs --category typecheck --corpus burgee --dir <checkout> --rounds 8 --env ci
//   node run.mjs --loc <dir>
import { spawnSync } from 'node:child_process';
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  mkdtempSync,
  existsSync,
  copyFileSync,
  rmSync,
  globSync,
  symlinkSync,
  realpathSync,
  lstatSync,
  unlinkSync,
} from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { gzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
export const categories = () =>
  readdirSync(join(HERE, 'contenders'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => read(join(HERE, 'contenders', f)));
export const corpora = () => read(join(HERE, 'corpora.json')).corpora;

// ---------- validate: every claim on the site has its backing ----------
const PARITY_KINDS = new Set([
  'diagnostics',
  'share-identical',
  'planted',
  'emitted',
  'exit',
  'lsp',
  'pipeline',
]);
export function validate(cats = categories(), results = loadResults(), parity = loadParity()) {
  const errs = [];
  for (const c of cats) {
    if (!PARITY_KINDS.has(c.parity?.kind))
      errs.push(`${c.category}: parity.kind must be one of ${[...PARITY_KINDS]}`);
    if (!c.contenders.some((x) => x.id === c.incumbent))
      errs.push(`${c.category}: incumbent ${c.incumbent} is not a contender`);
    for (const x of c.contenders) {
      const at = `${c.category}/${x.id}`;
      if (c.category === 'pipeline') {
        errs.push(...stackErrors(x, c, cats).map((e) => `${at}: ${e}`));
        continue;
      }
      for (const k of ['name', 'package', 'version', 'description', 'unique'])
        if (!x[k]) errs.push(`${at}: missing ${k}`);
      if (!['yes', 'no'].includes(x.incremental))
        errs.push(`${at}: incremental must be "yes" or "no"`);
      if (!x.commands || !Object.values(x.commands).some((m) => m.cold))
        errs.push(`${at}: no cold command`);
      if (
        x.incremental === 'yes' &&
        c.category !== 'lsp' &&
        !x.status &&
        !Object.values(x.commands).some((m) => m.warm)
      )
        errs.push(`${at}: incremental "yes" needs a warm command`);
      if (
        x.incremental === 'no' &&
        !x.gaps?.some((g) => /warm|incremental|cache/i.test(g)) &&
        c.category !== 'run' &&
        c.category !== 'bundle' &&
        c.category !== 'minify' &&
        !x.status
      )
        errs.push(`${at}: incremental "no" needs a footnote saying what the warm column shows`);
    }
  }
  for (const r of results) {
    const cat = cats.find((c) => c.category === r.category);
    if (!cat) {
      errs.push(`${r.file}: unknown category ${r.category}`);
      continue;
    }
    for (const row of r.rows) {
      const at = `${r.file}: ${row.contender}`;
      const x = cat.contenders.find((c) => c.id === row.contender);
      if (!x) {
        errs.push(`${at}: not a contender`);
        continue;
      }
      const pinned = x.steps ? stackVersion(x, cats) : x.version;
      if (row.version !== pinned)
        errs.push(`${at}: version ${row.version} is not the pinned ${pinned}`);
      for (const run of row.steps ? ['cold', 'warm'] : []) {
        const sum = Object.values(row.steps).reduce((n, z) => n + z[run], 0);
        if (Math.abs(sum - row[run].median) > 0.01)
          errs.push(`${at}: ${run} steps add up to ${sum.toFixed(3)}, not ${row[run].median}`);
      }
      if (cat.parity.sets && !cat.parity.sets[row.set]) {
        errs.push(`${at}: no rule set; expected ${Object.keys(cat.parity.sets).join(' or ')}`);
        continue;
      }
      if (
        !parity.some(
          (p) =>
            p.category === r.category &&
            p.corpus === r.corpus &&
            p.contender === row.contender &&
            p.set === row.set &&
            p.pass,
        )
      )
        errs.push(
          `${at}${row.set ? ` (${row.set})` : ''}: published without a passing parity record for ${r.corpus}`,
        );
      if (row.star && !row.footnote) errs.push(`${at}: * without a footnote`);
    }
  }
  return errs;
}

function loadJsonDir(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .filter((f) => String(f).endsWith('.json'))
    .map((f) => ({ ...read(join(dir, f)), file: join(relative(HERE, dir), String(f)) }));
}
export const loadResults = () => loadJsonDir(join(HERE, 'results'));
export const loadParity = () =>
  loadJsonDir(join(HERE, 'parity')).flatMap((p) =>
    p.records.map((r) => ({ ...r, category: p.category, corpus: p.corpus })),
  );

// ---------- whole pipelines ----------
// A stack names, per category, the contender that does that step, so commands and versions
// live only on that category's own page.
export const PIPELINE = ['install', 'typecheck', 'lint', 'format', 'test', 'bundle'];
const stepTool = (x, step, cats) => {
  const cat = cats.find((c) => c.category === step);
  return { cat, tool: cat?.contenders.find((t) => t.id === x.steps?.[step]) };
};
const stackVersion = (x, cats) =>
  PIPELINE.map((step) => {
    const { tool } = stepTool(x, step, cats);
    return `${tool?.name} ${tool?.version}`;
  }).join(', ');

function stackErrors(x, cat, cats) {
  const errs = [];
  for (const k of ['name', 'description', 'unique']) if (!x[k]) errs.push(`missing ${k}`);
  for (const step of PIPELINE)
    if (!stepTool(x, step, cats).tool)
      errs.push(`${step}: ${x.steps?.[step]} is not a contender in ${step}`);
  // A step the stack has no tool for runs the incumbent's, and the page must say why.
  const classic = cat.contenders.find((c) => c.id === cat.incumbent);
  for (const [step, why] of Object.entries(x.borrowed ?? {})) {
    if (!why) errs.push(`${step}: * without a footnote`);
    if (x.steps?.[step] !== classic?.steps?.[step])
      errs.push(`${step}: a borrowed step uses ${classic?.name}'s tool`);
  }
  return errs;
}

const LINT_SET = 'syntax'; // the only rule set every linter here has
const stepCommands = (x, step, corpus, cats) => {
  const { cat, tool } = stepTool(x, step, cats);
  return { cat, tool, c: commandsFor(tool, corpus, step === 'lint' ? LINT_SET : undefined) };
};

// Runs a stack's six steps in order, each timed, and stops at the first that fails.
function runStack(x, corpus, dir, cats, which, swap) {
  const steps = {};
  for (const step of PIPELINE) {
    const { cat, tool, c } = stepCommands(x, step, corpus, cats);
    writeFileList(cat, dir);
    if (step === 'format') swap('formatted');
    const r = timeOnce(expand(c[which] ?? c.cold, corpus, dir), dir);
    if (step === 'format') swap('committed');
    if (!(tool.okExit ?? [0]).includes(r.status)) {
      console.error(`${x.id}: ${step} exited ${r.status}\n${r.out.slice(-600)}`);
      return { failed: step };
    }
    steps[step] = { s: +r.s.toFixed(3), rssMB: r.rssMB };
  }
  return { steps, total: Object.values(steps).reduce((n, z) => n + z.s, 0) };
}

// One stack, cold then warm. Its format step checks a tree in its own formatter's style; the others
// see the committed sources, since a corpus's tests may read them. Off the clock: that rewrite, the
// installer's lockfile, and the run that fills the caches warm starts from.
function stackRound(x, corpus, dir, cats) {
  const format = stepCommands(x, 'format', corpus, cats);
  const install = stepCommands(x, 'install', corpus, cats);
  // As install's own reset, but restores deleted files only: caches compare file times.
  const reset = () =>
    sh(
      'find . -name node_modules -prune -exec rm -rf {} +; git ls-files -dz | xargs -0r git checkout -q --',
      dir,
    );
  const cache = join(dir, '.bench-cache');
  // Both versions of every reformatted file, in archives because those keep file times.
  const trees = mkdtempSync(join(os.tmpdir(), 'stack-'));
  const must = (cmd) => {
    const r = sh(`set -o pipefail; ${cmd}`, dir);
    if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr}`);
  };
  const list = shQuote(join(trees, 'files'));
  const tar = (tree) => shQuote(join(trees, `${tree}.tar`));
  // `test -s`: with nothing reformatted there is nothing to swap, and tar refuses an empty archive.
  const save = (tree) => must(`! test -s ${list} || tar -cf ${tar(tree)} --null -T ${list}`);
  const swap = (tree) => must(`! test -s ${list} || tar -xf ${tar(tree)}`);
  try {
    // The last stack's lockfiles: an installer that finds another tool's may start from it.
    must('git clean -fdq');
    writeFileList(format.cat, dir);
    if (format.c.write)
      settle(expand(format.c.write, corpus, dir), expand(format.c.cold, corpus, dir), dir);
    must(`git diff --name-only --diff-filter=M -z > ${list}`);
    save('formatted');
    must(`xargs -0r git checkout -q -- < ${list}`);
    save('committed');
    swap('committed'); // archives may round file times, so start from the rounded ones
    const clear = () => {
      rmSync(cache, { recursive: true, force: true });
      mkdirSync(cache, { recursive: true });
      // An installer's cache holds other packages' sources, which are not the corpus's to lint.
      writeFileSync(join(cache, '.gitignore'), '*\n');
    };
    clear();
    const lock = makeLock(install.c, corpus, dir);
    if (lock && lock.status !== 0) {
      console.error(`${x.id}: lockfile exited ${lock.status}\n${lock.stderr.slice(-600)}`);
      return { cold: { failed: 'install' } };
    }
    clear();
    reset();
    const cold = runStack(x, corpus, dir, cats, 'cold', swap);
    if (cold.failed) return { cold };
    reset();
    const prime = runStack(x, corpus, dir, cats, 'warm', swap);
    if (prime.failed) return { cold, warm: prime };
    reset();
    return { cold, warm: runStack(x, corpus, dir, cats, 'warm', swap) };
  } finally {
    rmSync(trees, { recursive: true, force: true });
    git(['checkout', '-q', '--', '.'], dir);
  }
}

// The round with the middle total, whole: steps from different rounds would not add up to it.
export function medianRound(rounds) {
  const byTotal = [...rounds].sort((a, b) => a.total - b.total);
  return byTotal[Math.floor((byTotal.length - 1) / 2)];
}

export function timeStacks(cat, corpus, dir, rounds, cats, ok = passedParity(cat, corpus)) {
  const xs = cat.contenders.filter((x) => ok.has(x.id));
  const acc = Object.fromEntries(xs.map((x) => [x.id, { cold: [], warm: [] }]));
  for (let r = 0; r < rounds; r++)
    for (let k = 0; k < xs.length; k++) {
      const x = xs[(k + r) % xs.length];
      for (const [run, z] of Object.entries(stackRound(x, corpus, dir, cats)))
        if (!z.failed) acc[x.id][run].push(z);
    }
  return xs
    .filter((x) => acc[x.id].cold.length && acc[x.id].warm.length)
    .map((x) => {
      const mid = { cold: medianRound(acc[x.id].cold), warm: medianRound(acc[x.id].warm) };
      const total = (run) => ({
        ...stats(acc[x.id][run].map((z) => z.total)),
        median: +mid[run].total.toFixed(3),
      });
      const why = Object.entries(x.borrowed ?? {}).map(
        ([step, reason]) => `${step} runs ${stepTool(x, step, cats).tool.name}: ${reason}.`,
      );
      return {
        contender: x.id,
        version: stackVersion(x, cats),
        cold: total('cold'),
        warm: total('warm'),
        oneFile: null,
        steps: Object.fromEntries(
          PIPELINE.map((s) => [s, { cold: mid.cold.steps[s].s, warm: mid.warm.steps[s].s }]),
        ),
        rssMB: Math.max(...acc[x.id].cold.flatMap((z) => PIPELINE.map((s) => z.steps[s].rssMB))),
        incremental: x.incremental,
        ...(why.length && { star: true, footnote: why.join(' ') }),
      };
    });
}

// A stack passes when each step passed on its own page and the six also pass back to back:
// the second half catches a tool that only works on another tool's install.
export function stackParity(cat, corpus, dir, cats, known) {
  return cat.contenders.map((x) => {
    const unproven = PIPELINE.filter(
      (step) =>
        !known.some(
          (p) =>
            p.category === step &&
            p.corpus === corpus.id &&
            p.contender === x.steps[step] &&
            p.set === (step === 'lint' ? LINT_SET : undefined) &&
            p.pass,
        ),
    );
    const { cold, warm } = unproven.length ? {} : stackRound(x, corpus, dir, cats);
    const failed = cold?.failed ?? warm?.failed;
    return {
      contender: x.id,
      version: stackVersion(x, cats),
      pass: !unproven.length && !failed,
      ...(unproven.length && { unproven }),
      ...(failed && { failed }),
    };
  });
}

// ---------- lines of code ----------
const CODE = /\.(c|m)?[jt]sx?$/;
export function loc(dir) {
  const files = git(['ls-files'], dir)
    .stdout.split('\n')
    .filter((f) => CODE.test(f) && !f.endsWith('.d.ts'));
  let lines = 0;
  for (const f of files) {
    try {
      lines += readFileSync(join(dir, f), 'utf8').split('\n').length;
    } catch {
      /* submodule or deleted */
    }
  }
  return { files: files.length, lines };
}

// ---------- diagnostics parity ----------
// Both forms: `file(1,2): error TS1` (--pretty false, CI) and `file:1:2 - error TS1` (pretty, a TTY or FORCE_COLOR).
const DIAG = /^(.+?)(?:\((\d+),(\d+)\):|:(\d+):(\d+) -) error (TS\d+)/;
export const parseDiagnostics = (text, dir = '.') =>
  [
    ...new Set(
      text
        .replace(/\x1b\[[0-9;]*m/g, '')
        // bun check without a TTY: <error file="a.ts" line="1" column="2" code="TS1">
        .replace(
          /<error file="([^"]+)" line="(\d+)" column="(\d+)" code="(TS\d+)">/g,
          '$1($2,$3): error $4',
        )
        // deno check: `TS1 [ERROR]: message`, source lines, then `at file:///checkout/a.ts:1:2`.
        .replace(
          /^(TS\d+) \[ERROR\]:[\s\S]*?^ +at (file:\/\/\S+?):(\d+):(\d+)$/gm,
          (_, code, url, line, col) =>
            `${relative(dir, fileURLToPath(url))}(${line},${col}): error ${code}`,
        )
        .split('\n')
        .map((l) => l.trim().match(DIAG))
        .filter(Boolean)
        .map((m) => `${m[1].replace(/\\/g, '/')}(${m[2] ?? m[4]},${m[3] ?? m[5]}) ${m[6]}`),
    ),
  ].sort();

export function compareDiagnostics(expected, actual) {
  const a = new Set(actual),
    e = new Set(expected);
  return { missing: expected.filter((d) => !a.has(d)), extra: actual.filter((d) => !e.has(d)) };
}

// ---------- commands ----------
const OPTS = { encoding: 'utf8', maxBuffer: 1 << 28 };
const git = (args, cwd) => spawnSync('git', args, { cwd, ...OPTS });
// A contender's command is a shell line from the committed contenders/*.json ($(...), &&), never user input.
// A command that outlives the cap (a test that never exits) is killed and counts as a failed round.
const CAP_S = Number(process.env.BENCH_CMD_TIMEOUT ?? 900);
const HAS_TIMEOUT = spawnSync('timeout', ['--version']).status === 0;
export function sh(cmd, cwd, env = process.env) {
  // GNU timeout signals the whole process group, so children (bun, esbuild) die with the shell.
  const [bin, args] = HAS_TIMEOUT
    ? ['timeout', ['-k', '10', String(CAP_S), 'bash', '-c', cmd]]
    : ['bash', ['-c', cmd]];
  // eslint-disable-next-line node-security/no-dynamic-command-string -- the command is committed config (contenders/*.json, corpora.json) reviewed in PRs; it needs a shell for $(...) and &&.
  return spawnSync(bin, args, {
    cwd,
    env,
    ...OPTS,
    timeout: (CAP_S + 20) * 1000,
    killSignal: 'SIGKILL',
  });
}
function expand(cmd, corpus, dir) {
  // {fixtures}: this folder's fixtures (hello.ts, tool configs); {files}: the category's file list.
  cmd = cmd
    .replaceAll('{fixtures}', join(HERE, 'fixtures'))
    .replaceAll('{files}', '$(cat .bench-files)')
    .replaceAll('{entry}', corpus.entry ?? 'src/Three.js')
    .replaceAll('{editFile}', corpus.editFile ?? 'src/Three.js');
  const targets = corpus.targets
    .flatMap((t) => (t.includes('*') ? globSync(t, { cwd: dir }) : [t]))
    .filter(Boolean);
  if (!cmd.includes('{target}')) return cmd;
  // ponytail: targets run one after another, as a CI job would; parallel targets if a corpus needs it.
  return targets
    .map((t, n) => cmd.replaceAll('{target}', t).replaceAll('{n}', String(n)))
    .join(' ; ');
}
// A category with rule sets (lint) keys its commands by set, not by corpus mode.
function commandsFor(x, corpus, set) {
  if (set) return x.commands[set];
  return x.commands[corpus.mode] ?? x.commands.project ?? x.commands.repo;
}
const toolsEnv = () => ({
  ...process.env,
  // Some runners print a different report to a coding agent, one the test count cannot read.
  CLAUDECODE: undefined,
  CLAUDE_CODE: undefined,
  AI_AGENT: undefined,
  CI: 'true', // no runner falls into watch mode
  PATH: `${join(HERE, '.tools', 'node_modules', '.bin')}:${process.env.PATH}`,
});

// Single quotes, not JSON.stringify: in double quotes the outer shell would expand $(cat .bench-files)
// and its newlines would split the inner command into one command per file.
export const shQuote = (s) => `'${s.replaceAll("'", `'\\''`)}'`;
export const timeWrap = (cmd, mac) =>
  `/usr/bin/time ${mac ? '-l' : "-f 'RSSKB %M'"} bash -c ${shQuote(cmd)}`;

export function timeOnce(cmd, dir) {
  // Peak RSS via /usr/bin/time: -l on macOS (bytes), -f %M on Linux (KB).
  const mac = process.platform === 'darwin';
  const wrapped = timeWrap(cmd, mac);
  const t0 = process.hrtime.bigint();
  const r = sh(wrapped, dir, toolsEnv());
  const s = Number(process.hrtime.bigint() - t0) / 1e9;
  const m = mac
    ? r.stderr.match(/(\d+)\s+maximum resident set size/)
    : r.stderr.match(/RSSKB (\d+)/);
  const rssMB = m ? Math.round(Number(m[1]) / (mac ? 1 << 20 : 1024)) : null;
  // A driver that starts a server times the server itself and prints what it measured.
  const own = (k) => r.stdout.match(new RegExp(`^BENCH_${k} ([\\d.]+)$`, 'm'))?.[1];
  const num = (v, or) => (v === undefined ? or : Number(v));
  return {
    s: num(own('S'), s),
    editS: num(own('EDIT_S'), null),
    rssMB: num(own('RSS_MB'), rssMB),
    status: r.status,
    // macOS `time` appends a page of statistics, which would hide the tool's own error.
    out: (r.stdout + r.stderr).split(/^\s+[\d.]+ real /m)[0],
  };
}

// A round whose tool exited non-zero is dropped, not timed: a crash must not enter the median.
// okExit: a linter that found an error exits 1 when it worked; a crash exits 2 or more.
export const passed = (sample, label, okExit = [0]) => {
  if (okExit.includes(sample.status)) return [sample.s];
  console.error(
    `dropped a failed round: ${label} exited ${sample.status}\n${(sample.out ?? '').slice(-600)}`,
  );
  return [];
};

export const stats = (xs) => {
  if (!xs.length) return null;
  const a = [...xs].sort((p, q) => p - q),
    n = a.length;
  const median = n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  return { median: +median.toFixed(3), min: +a[0].toFixed(3), n };
};

// One rewrite is not always a fixed point: on burgee Prettier, oxfmt and bun fmt need two before
// their own check passes, Biome three. Untimed. ponytail: 5 passes, raise if a tool needs more.
export function settle(write, check, dir) {
  for (let i = 0; i < 5; i++) {
    sh(write, dir, toolsEnv());
    if (sh(check, dir, toolsEnv()).status === 0) return true;
  }
  return false;
}

const GAP_SCOPE = /^(build|project|repo|syntax|typed|js|dts|types|rules): /;

// Interleaved rounds, order rotated each round, so machine-load drift hits every contender alike.
// Only tools whose output matched the incumbent on this corpus are timed: run --parity first.
const passedParity = (cat, corpus, set) =>
  new Set(
    loadParity()
      .filter(
        (p) => p.category === cat.category && p.corpus === corpus.id && p.set === set && p.pass,
      )
      .map((p) => p.contender),
  );

// Off the clock: the tool's own lockfile, made once from the corpus's.
const makeLock = (c, corpus, dir) => c.lock && sh(expand(c.lock, corpus, dir), dir, toolsEnv());

export function time(cat, corpus, dir, rounds, set, ok = passedParity(cat, corpus, set)) {
  const xs = cat.contenders.filter((x) => !x.status && commandsFor(x, corpus, set) && ok.has(x.id));
  if (!xs.length) {
    console.error(
      `no contender passed parity for ${[cat.category, set, corpus.id].filter(Boolean).join('/')}; run --parity first`,
    );
    return [];
  }
  const acc = Object.fromEntries(
    xs.map((x) => [x.id, { cold: [], warm: [], oneFile: [], off: [], rss: 0 }]),
  );
  // An install tool must not start from the tree the last one left behind.
  // Nor from a lockfile another tool rewrote: `npm ci` turns Yarn's into the old v1 format.
  let locks = [];
  const reset = () => {
    if (cat.reset) sh(cat.reset, dir);
    for (const [f, text] of locks) writeFileSync(f, text);
  };
  for (const x of xs) makeLock(commandsFor(x, corpus, set), corpus, dir);
  locks = (cat.locks ?? [])
    .map((f) => join(dir, f))
    .filter((f) => existsSync(f))
    .map((f) => [f, readFileSync(f)]);
  // The one-file column has no meaning for an install, and the edit would run it again.
  const edit = !cat.reset && corpus.editFile && join(dir, corpus.editFile);
  for (let r = 0; r < rounds; r++) {
    for (let k = 0; k < xs.length; k++) {
      const x = xs[(k + r) % xs.length],
        c = commandsFor(x, corpus, set),
        a = acc[x.id];
      // A formatter is timed checking a tree in its own style, as CI runs it; restored below.
      if (c.write) settle(expand(c.write, corpus, dir), expand(c.cold, corpus, dir), dir);
      // After settling, whose checks may fill the cache a cold run must not have.
      rmSync(join(dir, '.bench-cache'), { recursive: true, force: true });
      mkdirSync(join(dir, '.bench-cache'), { recursive: true });
      reset();
      // The same work without the measured extra (coverage), so the row can show what that costs.
      if (c.off) {
        a.off.push(...passed(timeOnce(expand(c.off, corpus, dir), dir), `${x.id} off, round ${r}`));
        reset();
      }
      const cold = timeOnce(expand(c.cold, corpus, dir), dir);
      a.cold.push(...passed(cold, `${x.id} cold, round ${r}`, x.okExit));
      if ((x.okExit ?? [0]).includes(cold.status)) a.rss = Math.max(a.rss, cold.rssMB ?? 0);
      const warmCmd = expand(c.warm ?? c.cold, corpus, dir);
      // Off the clock: a cold run that skips the cache (`--no-cache`) leaves nothing for warm to find.
      if (c.warm) {
        reset();
        sh(warmCmd, dir, toolsEnv());
      }
      reset();
      const warm = timeOnce(warmCmd, dir);
      a.warm.push(...passed(warm, `${x.id} warm, round ${r}`, x.okExit));
      if (warm.status === 0 && warm.editS != null) a.oneFile.push(warm.editS);
      else if (edit) {
        let src;
        try {
          src = readFileSync(edit, 'utf8');
        } catch (e) {
          if (e.code !== 'ENOENT') throw e;
          continue; // the corpus has no edit file: the one-file column stays empty
        }
        // New content every time: a task runner would answer a repeated edit from its cache.
        writeFileSync(edit, `${src}\nexport const __benchEdit = ${Date.now()};\n`);
        a.oneFile.push(...passed(timeOnce(warmCmd, dir), `${x.id} one-file, round ${r}`, x.okExit));
        git(['checkout', '--', corpus.editFile], dir);
      }
      if (c.write) git(['checkout', '--', '.'], dir);
    }
  }
  return xs
    .map((x) => {
      const a = acc[x.id];
      const row = {
        ...(set && { set }),
        contender: x.id,
        version: x.version,
        cold: stats(a.cold),
        warm: stats(a.warm),
        oneFile: stats(a.oneFile),
        ...(a.off.length && { off: stats(a.off) }),
        rssMB: a.rss || null,
        incremental: x.incremental,
      };
      // A gap may name the corpus mode or rule set it applies to: "build: ..." shows only on
      // build-mode corpora, "typed: ..." only in the typed table.
      const gaps = (x.gaps ?? [])
        .filter((g) => !GAP_SCOPE.test(g) || g.startsWith(`${set ?? corpus.mode}: `))
        .map((g) => g.replace(GAP_SCOPE, ''));
      if (gaps.length) Object.assign(row, { star: true, footnote: gaps.join(' ') });
      return row;
    })
    .filter((row) => row.cold); // every cold round failed: no row, not a row of crashes
}

// What a bundler or minifier wrote: its JavaScript's size, and whether Node can parse it.
export function outputSize(outDir) {
  const files = globSync('**/*.{js,mjs}', { cwd: outDir }).map((f) => join(outDir, f));
  if (!files.length) return null;
  const code = files.map((f) => readFileSync(f));
  return {
    rawBytes: code.reduce((n, b) => n + b.length, 0),
    gzipBytes: code.reduce((n, b) => n + gzipSync(b).length, 0),
    parses: files.every((f) => spawnSync(process.execPath, ['--check', f]).status === 0),
  };
}

// Line coverage per file, from the lcov report a coverage tool wrote.
function lcovLines(file) {
  const files = {};
  let at;
  for (const l of existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []) {
    if (l.startsWith('SF:')) files[(at = l.slice(3))] = { found: 0, hit: 0 };
    else if (l.startsWith('LF:')) files[at].found = +l.slice(3);
    else if (l.startsWith('LH:')) files[at].hit = +l.slice(3);
  }
  return files;
}
// Share of lines covered, over the files every tool reports: which files count is a config choice,
// which lines ran is not. Tools name one file relative to different folders, so match by suffix.
function linePcts(reports) {
  const same = (a, b) => a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);
  const all = Object.values(reports).filter((r) => Object.keys(r).length);
  const shared = (f) => all.every((r) => Object.entries(r).some(([g, n]) => same(f, g) && n.found));
  return Object.fromEntries(
    Object.entries(reports).map(([id, files]) => {
      const ns = Object.keys(files)
        .filter(shared)
        .map((f) => files[f]);
      const sum = (k) => ns.reduce((n, x) => n + x[k], 0);
      return [id, ns.length ? +((sum('hit') / sum('found')) * 100).toFixed(1) : null];
    }),
  );
}

// ---------- parity ----------
// A category with a file list (format) runs on the files it names, not on whatever `.` holds:
// corpora keep deliberately broken fixtures, and no formatter should be timed on those. A file the
// incumbent cannot parse is dropped for every tool: one is enough to fail its whole run.
const unreadable = new Map(); // per checkout: a pipeline round writes the list again
export function writeFileList(cat, dir) {
  if (!cat.files) return;
  const list = join(dir, '.bench-files');
  const files = git(['ls-files', '--', ...cat.files], dir).stdout;
  writeFileSync(list, files);
  if (!cat.unreadable) return;
  if (!unreadable.has(dir)) {
    const r = sh(expand(cat.unreadable, { targets: [] }, dir), dir, toolsEnv());
    const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, '');
    const bad = out.matchAll(/^\[error\] (.+?): SyntaxError/gm);
    unreadable.set(dir, new Set([...bad].map((m) => m[1])));
  }
  const bad = unreadable.get(dir);
  writeFileSync(
    list,
    files
      .split('\n')
      .filter((f) => !bad.has(f))
      .join('\n'),
  );
}

// Each rule set is timed on its own parity, so one the incumbent fails does not cancel the rest.
export const incumbentPassed = (cat, records) =>
  records.some((r) => r.contender === cat.incumbent && r.pass);

// The planted file's lines a linter reported, as `path:line:col` or as ESLint's path line
// followed by indented `line:col` rows.
export function plantedLines(output) {
  const lines = new Set();
  let under = false;
  for (const l of output.replace(/\x1b\[[0-9;]*m/g, '').split('\n')) {
    const at = l.match(/__planted_lint__\.ts:(\d+)/);
    if (at) lines.add(+at[1]);
    under = l.trimEnd().endsWith('__planted_lint__.ts') || (under && l.trim() !== '');
    const row = under && l.match(/^\s+(\d+):\d+\s/);
    if (row) lines.add(+row[1]);
  }
  return [...lines].sort((a, b) => a - b);
}

const testCount = (r) =>
  Math.max(
    0,
    ...[
      ...(r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, '').matchAll(/(\d+) pass|\bpass (\d+)/g),
    ].map((m) => +(m[1] ?? m[2])),
  );

export function parity(cat, corpus, dir) {
  if (cat.parity.kind === 'pipeline')
    return stackParity(cat, corpus, dir, categories(), loadParity());
  writeFileList(cat, dir);
  const xs = cat.contenders.filter((x) => !x.status && commandsFor(x, corpus));
  const run = (x) => sh(expand(commandsFor(x, corpus).cold, corpus, dir), dir, toolsEnv());
  const records = [];
  if (cat.parity.kind === 'diagnostics') {
    const planted = join(dir, dirname(corpus.editFile ?? 'src/x.ts'), '__planted__.ts');
    const pass = (withPlanted) => {
      if (withPlanted) copyFileSync(join(HERE, 'fixtures', 'planted-errors.ts'), planted);
      try {
        return Object.fromEntries(
          xs.map((x) => {
            const r = run(x);
            return [x.id, parseDiagnostics(r.stdout + r.stderr, realpathSync(dir))];
          }),
        );
      } finally {
        rmSync(planted, { force: true });
      }
    };
    const clean = pass(false),
      dirty = pass(true);
    for (const x of xs) {
      const a = compareDiagnostics(clean[cat.incumbent], clean[x.id]);
      const b = compareDiagnostics(dirty[cat.incumbent], dirty[x.id]);
      const plantedFound = dirty[x.id].filter((d) => d.includes('__planted__')).length;
      records.push({
        contender: x.id,
        version: x.version,
        pass:
          !a.missing.length &&
          !a.extra.length &&
          !b.missing.length &&
          !b.extra.length &&
          plantedFound > 0,
        clean: a,
        planted: b,
        plantedFound,
      });
    }
  } else if (cat.parity.kind === 'planted') {
    const planted = join(dir, '__planted_lint__.ts');
    copyFileSync(join(HERE, 'fixtures', 'planted-lint.ts'), planted);
    try {
      for (const [set, { lines: expected }] of Object.entries(cat.parity.sets)) {
        for (const x of cat.contenders.filter((x) => !x.status && commandsFor(x, corpus, set))) {
          const r = sh(expand(commandsFor(x, corpus, set).cold, corpus, dir), dir, toolsEnv());
          const lines = plantedLines(r.stdout + r.stderr);
          records.push({
            set,
            contender: x.id,
            version: x.version,
            pass: (x.okExit ?? [0]).includes(r.status) && expected.every((l) => lines.includes(l)),
            status: r.status,
            lines,
          });
        }
      }
    } finally {
      rmSync(planted, { force: true });
    }
  } else if (cat.parity.kind === 'emitted') {
    const files = git(['ls-files', '--', ...cat.files], dir)
      .stdout.split('\n')
      .filter(Boolean);
    const out = join(dir, '.bench-out');
    for (const [set, { ext }] of Object.entries(cat.parity.sets)) {
      for (const x of cat.contenders.filter((x) => !x.status && commandsFor(x, corpus, set))) {
        rmSync(out, { recursive: true, force: true });
        const r = sh(expand(commandsFor(x, corpus, set).cold, corpus, dir), dir, toolsEnv());
        const missing = files.flatMap((f) =>
          ext.map((e) => f.replace(/\.ts$/, e)).filter((f) => !existsSync(join(out, f))),
        );
        records.push({
          set,
          contender: x.id,
          version: x.version,
          pass: r.status === 0 && files.length > 0 && !missing.length,
          status: r.status,
          files: files.length,
          missing: missing.length,
        });
      }
    }
  } else if (cat.parity.kind === 'share-identical') {
    const listed = cat.files
      ? readFileSync(join(dir, '.bench-files'), 'utf8')
      : git(['ls-files'], dir).stdout;
    const total = listed.trim().split('\n').length;
    // The baseline is the incumbent's own output, staged in the index: corpora are not
    // Prettier-clean, so "identical" means identical to what Prettier writes, not to HEAD.
    const write = (x) => sh(expand(commandsFor(x, corpus).write, corpus, dir), dir, toolsEnv());
    const base = write(cat.contenders.find((x) => x.id === cat.incumbent));
    sh('git add -u', dir);
    for (const x of xs) {
      const wr = x.id === cat.incumbent ? base : write(x);
      const changed = sh('git diff --name-only', dir)
        .stdout.trim()
        .split('\n')
        .filter(Boolean).length;
      sh('git checkout -- .', dir);
      records.push({
        contender: x.id,
        version: x.version,
        pass: wr.status === 0, // a formatter that crashed changed nothing; that is not 100% identical
        status: wr.status,
        identicalShare: wr.status === 0 ? +((total - changed) / total).toFixed(4) : null,
      });
    }
    sh('git reset -q --hard', dir); // back to the pinned sha
  } else if (cat.parity.kind === 'lsp') {
    // The driver exits 0 only when the server reported the planted error, before and after an edit.
    for (const set of Object.keys(cat.parity.sets)) {
      for (const x of cat.contenders.filter((x) => !x.status && commandsFor(x, corpus, set))) {
        const r = timeOnce(expand(commandsFor(x, corpus, set).cold, corpus, dir), dir);
        const pass = r.status === 0 && r.editS != null;
        records.push({ set, contender: x.id, version: x.version, pass, status: r.status });
      }
    }
  } else {
    // exit: exit 0 on the clean corpus.
    // ponytail: exit-code parity only; the per-category stricter parity in the spec replaces this per category.
    const lcov = {};
    for (const x of xs) {
      rmSync(join(dir, '.bench-out'), { recursive: true, force: true });
      const lock = makeLock(commandsFor(x, corpus), corpus, dir);
      if (cat.reset) sh(cat.reset, dir);
      let r = run(x);
      // The tool says it worked; the probe looks at what it left behind.
      if (r.status === 0 && cat.parity.probe) r = sh(expand(cat.parity.probe, corpus, dir), dir);
      if (r.status !== 0) {
        const said = [lock, r].map((z) => z && (z.stdout + z.stderr).trim().slice(-600));
        console.error(`${x.id}: exited ${r.status}\n${said.filter(Boolean).join('\n--- run\n')}`);
      }
      if (cat.parity.lcov) lcov[x.id] = lcovLines(join(dir, '.bench-out', 'lcov.info'));
      const out = r.status === 0 ? outputSize(join(dir, '.bench-out')) : null;
      // A runner whose glob matched nothing also exits 0, so count the tests it says passed.
      const tests = cat.parity.tests && testCount(r);
      // The warm column must be the same work: `--changed` on a clean tree runs nothing and looks fast.
      const { warm } = commandsFor(x, corpus);
      const warmTests =
        cat.parity.tests && warm
          ? testCount(sh(expand(warm, corpus, dir), dir, toolsEnv()))
          : tests;
      // With one failing test planted, a runner that still exits 0 is not checking anything.
      const plantCaught =
        cat.parity.plant &&
        sh(expand(commandsFor(x, corpus).cold, corpus, dir), dir, {
          ...toolsEnv(),
          BENCH_PLANT: '1',
        }).status !== 0;
      records.push({
        contender: x.id,
        version: x.version,
        pass:
          r.status === 0 &&
          out?.parses !== false &&
          tests !== 0 &&
          warmTests === tests &&
          plantCaught !== false,
        ...(cat.parity.plant && { plantCaught }),
        status: r.status,
        ...(cat.parity.tests && { tests }),
        strict: false,
        ...(out && { rawBytes: out.rawBytes, gzipBytes: out.gzipBytes }),
      });
    }
    if (cat.parity.lcov) {
      const pct = linePcts(lcov);
      for (const rec of records) {
        rec.linePct = pct[rec.contender];
        const gap = Math.abs(rec.linePct - pct[cat.incumbent]);
        rec.pass &&= rec.linePct != null && gap <= cat.parity.lcov;
      }
    }
  }
  return records;
}

// ---------- install pinned tools ----------
// typescript and typescript-6 both ship a `tsc`, and npm links whichever it reaches last.
export function linkBins(dir, packages) {
  for (const p of packages) {
    const { bin } = JSON.parse(readFileSync(join(dir, 'node_modules', p, 'package.json'), 'utf8'));
    const bins = typeof bin === 'string' ? { [p.split('/').pop()]: bin } : (bin ?? {});
    for (const [name, file] of Object.entries(bins)) {
      const link = join(dir, 'node_modules/.bin', name);
      // Not rmSync: Node 24.12 and 24.13 leave a link whose target is missing in place.
      if (lstatSync(link, { throwIfNoEntry: false })) unlinkSync(link);
      symlinkSync(join('..', p, file), link);
    }
  }
}

function install() {
  const deps = {};
  const overrides = {};
  const measured = new Set();
  for (const c of categories())
    for (const x of c.contenders) {
      if (x.steps || x.status || ['bun', 'deno', 'node', 'npm'].includes(x.package)) continue;
      deps[x.package] = x.version;
      measured.add(x.package);
      Object.assign(deps, x.extraPackages ?? {});
      Object.assign(overrides, x.overrides ?? {}); // a transitive pin a tool needs; its gap says why
    }
  mkdirSync(join(HERE, '.tools'), { recursive: true });
  writeFileSync(
    join(HERE, '.tools', 'package.json'),
    JSON.stringify({ private: true, dependencies: deps, overrides }, null, 2),
  );
  // typescript-eslint pins a typescript peer below 7; it gets the typescript-6 beside it.
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--legacy-peer-deps'], {
    cwd: join(HERE, '.tools'),
    stdio: 'inherit',
  });
  if (r.status === 0) linkBins(join(HERE, '.tools'), measured);
  process.exit(r.status ?? 1);
}

// ---------- CLI ----------
function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? def : process.argv[i + 1];
}
const has = (name) => process.argv.includes(`--${name}`);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (has('validate')) {
    const errs = validate();
    for (const e of errs) console.error(`✗ ${e}`);
    console.log(
      errs.length
        ? `${errs.length} problem(s)`
        : `ok: ${categories().length} categories, ${loadResults().length} result file(s)`,
    );
    process.exit(errs.length ? 1 : 0);
  }
  if (has('install')) install();
  if (has('loc')) {
    console.log(JSON.stringify(loc(arg('loc'))));
    process.exit(0);
  }
  const cat = categories().find((c) => c.category === arg('category'));
  const corpus = corpora().find((c) => c.id === arg('corpus'));
  const dir = arg('dir');
  if (!cat || !corpus || !dir) {
    console.error('need --category, --corpus and --dir (or --validate / --install / --loc)');
    process.exit(2);
  }
  // Parity and timing write into the checkout and restore with git checkout: never on uncommitted work.
  if (sh('git status --porcelain --untracked-files=no', dir).stdout.trim()) {
    console.error(`${dir} has uncommitted changes; use a clean checkout of ${corpus.sha}`);
    process.exit(2);
  }
  const date = arg('date', new Date().toISOString().slice(0, 10));
  writeFileList(cat, dir);
  if (has('parity')) {
    const records = parity(cat, corpus, dir);
    const out = join(HERE, 'parity', cat.category, `${corpus.id}.json`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(
      out,
      JSON.stringify(
        { category: cat.category, corpus: corpus.id, sha: corpus.sha, date, records },
        null,
        2,
      ) + '\n',
    );
    for (const r of records)
      console.log(`${r.pass ? '✓' : '✗'} ${r.set ? `${r.set} ` : ''}${r.contender}`);
    process.exit(incumbentPassed(cat, records) ? 0 : 1);
  }
  const env = arg('env', 'local');
  const sets = cat.parity.sets ? Object.keys(cat.parity.sets) : [undefined];
  const rounds = Number(arg('rounds', 5));
  const rows =
    cat.parity.kind === 'pipeline'
      ? timeStacks(cat, corpus, dir, rounds, categories())
      : sets.flatMap((set) => time(cat, corpus, dir, rounds, set));
  if (!rows.length) process.exit(2);
  const out = join(HERE, 'results', env, cat.category, `${corpus.id}-${date}.json`);
  mkdirSync(dirname(out), { recursive: true });
  const machine = {
    os: `${os.platform()} ${os.release()}`,
    cpu: os.cpus()[0]?.model,
    cores: os.cpus().length,
    memGB: Math.round(os.totalmem() / 2 ** 30),
  };
  writeFileSync(
    out,
    JSON.stringify(
      {
        category: cat.category,
        corpus: corpus.id,
        sha: corpus.sha,
        shape: corpus.shape,
        loc: loc(dir),
        env,
        date,
        machine,
        rows,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`wrote ${relative(process.cwd(), out)}`);
}
