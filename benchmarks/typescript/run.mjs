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
  existsSync,
  copyFileSync,
  rmSync,
  globSync,
  symlinkSync,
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
      if (row.version !== x.version)
        errs.push(`${at}: version ${row.version} is not the pinned ${x.version}`);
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
export const parseDiagnostics = (text) =>
  [
    ...new Set(
      text
        .replace(/\x1b\[[0-9;]*m/g, '')
        // bun check without a TTY: <error file="a.ts" line="1" column="2" code="TS1">
        .replace(
          /<error file="([^"]+)" line="(\d+)" column="(\d+)" code="(TS\d+)">/g,
          '$1($2,$3): error $4',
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
    out: r.stdout + r.stderr,
  };
}

// A round whose tool exited non-zero is dropped, not timed: a crash must not enter the median.
// okExit: a tool whose findings can't be downgraded to warnings (deno lint) exits 1 when it worked.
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
  const reset = () => cat.reset && sh(cat.reset, dir);
  for (const x of xs) makeLock(commandsFor(x, corpus, set), corpus, dir);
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
        writeFileSync(edit, `${src}\nexport const __benchEdit = 1;\n`);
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
// corpora keep deliberately broken fixtures, and no formatter should be timed on those.
export function writeFileList(cat, dir) {
  if (cat.files)
    writeFileSync(join(dir, '.bench-files'), git(['ls-files', '--', ...cat.files], dir).stdout);
}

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
            return [x.id, parseDiagnostics(r.stdout + r.stderr)];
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
    const total = (
      cat.files ? git(['ls-files', '--', ...cat.files], dir) : git(['ls-files'], dir)
    ).stdout
      .trim()
      .split('\n').length;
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
      makeLock(commandsFor(x, corpus), corpus, dir);
      if (cat.reset) sh(cat.reset, dir);
      let r = run(x);
      // The tool says it worked; the probe looks at what it left behind.
      if (r.status === 0 && cat.parity.probe) r = sh(expand(cat.parity.probe, corpus, dir), dir);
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
      if (x.status || ['bun', 'deno', 'node', 'npm'].includes(x.package)) continue;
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
    process.exit(records.some((r) => r.contender === cat.incumbent && !r.pass) ? 1 : 0);
  }
  const env = arg('env', 'local');
  const sets = cat.parity.sets ? Object.keys(cat.parity.sets) : [undefined];
  const rows = sets.flatMap((set) => time(cat, corpus, dir, Number(arg('rounds', 5)), set));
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
