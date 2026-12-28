import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  validate,
  plantedLines,
  categories,
  corpora,
  parseDiagnostics,
  compareDiagnostics,
  stats,
  passed,
  settle,
  parity,
  timeOnce,
  time,
  outputSize,
  linkBins,
  PIPELINE,
  stackParity,
  timeStacks,
  medianRound,
  writeFileList,
  incumbentPassed,
  sh,
} from './run.mjs';

const cats = categories();
const row = (over = {}) => ({
  contender: 'tsrs',
  version: '7.1.0',
  cold: { median: 1, min: 1, n: 1 },
  ...over,
});
const result = (rows) => [{ file: 'r.json', category: 'typecheck', corpus: 'burgee', rows }];
const pass = [{ category: 'typecheck', corpus: 'burgee', contender: 'tsrs', pass: true }];

test('the committed contenders, results and parity records validate', () => {
  assert.deepEqual(validate(), []);
});

test('a result without a passing parity record is refused', () => {
  assert.match(validate(cats, result([row()]), []).join('\n'), /without a passing parity record/);
  assert.match(
    validate(cats, result([row()]), [{ ...pass[0], pass: false }]).join('\n'),
    /without a passing parity record/,
  );
  assert.deepEqual(validate(cats, result([row()]), pass), []);
});

test('a * without a footnote is refused', () => {
  assert.match(
    validate(cats, result([row({ star: true })]), pass).join('\n'),
    /\* without a footnote/,
  );
});

test('a version other than the pinned one is refused', () => {
  assert.match(
    validate(cats, result([row({ version: '7.0.0' })]), pass).join('\n'),
    /not the pinned/,
  );
});

test('a contender missing its description or parity kind is refused', () => {
  const broken = structuredClone(cats);
  delete broken[0].contenders[0].unique;
  broken[0].parity.kind = 'vibes';
  const errs = validate(broken, [], []).join('\n');
  assert.match(errs, /missing unique/);
  assert.match(errs, /parity.kind/);
});

test('diagnostics parse the same from tsc and bun output, and a missed planted error shows', () => {
  const tsc =
    'src/a.ts(1,14): error TS2322: Type string is not assignable.\nsrc/a.ts(3,3): error TS2345: nope';
  const bun = 'src\\a.ts(1,14): error TS2322: Type string is not assignable.';
  const t = parseDiagnostics(tsc),
    b = parseDiagnostics(bun);
  assert.deepEqual(t, ['src/a.ts(1,14) TS2322', 'src/a.ts(3,3) TS2345']);
  assert.deepEqual(compareDiagnostics(t, b), { missing: ['src/a.ts(3,3) TS2345'], extra: [] });
  assert.deepEqual(
    parseDiagnostics('<error file="src/a.ts" line="1" column="14" code="TS2322">\nmsg\n</error>'),
    ['src/a.ts(1,14) TS2322'],
  );
  // tsc's coloured TTY form parses to the same key.
  assert.deepEqual(
    parseDiagnostics(
      '\x1b[96msrc/a.ts\x1b[0m:\x1b[93m1\x1b[0m:\x1b[93m14\x1b[0m - \x1b[91merror\x1b[0m\x1b[90m TS2322: \x1b[0mx',
    ),
    ['src/a.ts(1,14) TS2322'],
  );
});

test("deno check's errors parse to the same key as tsc's", () => {
  const out = [
    '\x1b[0m\x1b[1mTS2322 \x1b[0m[ERROR]: Type string is not assignable to type number.',
    "export const a: number = 'x';",
    '\x1b[0m\x1b[31m             ^\x1b[0m',
    '    at \x1b[0m\x1b[36mfile:///repo/src/a.ts\x1b[0m:\x1b[0m\x1b[33m1\x1b[0m:\x1b[0m\x1b[33m14\x1b[0m',
    '',
    'TS7006 [ERROR]: Parameter b implicitly has an any type.',
    '    at file:///repo/src/b.ts:2:3',
  ].join('\n');
  assert.deepEqual(parseDiagnostics(out, '/repo'), [
    'src/a.ts(1,14) TS2322',
    'src/b.ts(2,3) TS7006',
  ]);
});

test('median of an even count averages the middle two', () => {
  assert.deepEqual(stats([4, 1, 3, 2]), { median: 2.5, min: 1, n: 4 });
});

test('a failed timing round is dropped, and no rounds at all give no stats', () => {
  assert.deepEqual(passed({ s: 1.5, status: 0 }, 'x'), [1.5]);
  assert.deepEqual(passed({ s: 0.1, status: 1 }, 'x'), []);
  assert.equal(stats([]), null);
});

test('a formatter is rewritten until its own check passes, and gives up on one that never does', () => {
  const dir = mkdtempSync(join(tmpdir(), 'settle-'));
  try {
    const writes = () => readFileSync(join(dir, 'n'), 'utf8').length;
    // Biome needs three passes on burgee before its own check accepts the tree.
    assert.equal(settle('printf x >> n', 'test $(wc -c < n) -ge 3', dir), true);
    assert.equal(writes(), 3);
    rmSync(join(dir, 'n'));
    assert.equal(settle('printf x >> n', 'false', dir), false);
    assert.equal(writes(), 5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a formatter that crashes fails share-identical parity', () => {
  const dir = mkdtempSync(join(tmpdir(), 'parity-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    writeFileSync(join(dir, 'a.ts'), 'export const a = 1;\n');
    execFileSync('git', ['add', '.'], { cwd: dir });
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x'], {
      cwd: dir,
    });
    const fmt = (id, write) => ({ id, version: '1', commands: { repo: { cold: 'true', write } } });
    const cat = {
      incumbent: 'ok',
      parity: { kind: 'share-identical' },
      contenders: [fmt('ok', 'true'), fmt('crash', 'exit 3')],
    };
    const records = parity(cat, { mode: 'repo', targets: ['.'] }, dir);
    assert.deepEqual(
      records.map((r) => [r.contender, r.pass]),
      [
        ['ok', true],
        ['crash', false],
      ],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const inRepo = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'parity-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
const repoCorpus = { mode: 'repo', targets: ['.'] };

test('a linter passes a rule set only when it reports every planted line of that set', () => {
  const says = (...lines) => ({
    cold: lines.map((n) => `echo __planted_lint__.ts:${n}:1`).join(';') || 'true',
  });
  const cat = {
    incumbent: 'both',
    parity: { kind: 'planted', sets: { syntax: { lines: [3, 4] }, typed: { lines: [5] } } },
    contenders: [
      { id: 'both', version: '1', commands: { syntax: says(3, 4), typed: says(5) } },
      { id: 'no-promise', version: '1', commands: { syntax: says(3, 4), typed: says(3, 4) } },
      { id: 'syntax-only', version: '1', commands: { syntax: says(3, 4) } },
      {
        id: 'exits-1',
        version: '1',
        okExit: [0, 1],
        commands: { syntax: { cold: `${says(3, 4).cold}; exit 1` } },
      },
      {
        id: 'killed',
        version: '1',
        commands: { syntax: { cold: `${says(3, 4).cold}; kill -9 $$` } },
      },
    ],
  };
  const records = inRepo((dir) => parity(cat, repoCorpus, dir));
  assert.deepEqual(
    records.map((r) => [r.set, r.contender, r.pass]),
    [
      ['syntax', 'both', true],
      ['syntax', 'no-promise', true],
      ['syntax', 'syntax-only', true],
      ['syntax', 'exits-1', true],
      ['syntax', 'killed', false],
      ['typed', 'both', true],
      ['typed', 'no-promise', false],
    ],
  );
});

test("planted lines are read from both a path:line format and ESLint's own", () => {
  const stylish =
    '/x/__planted_lint__.ts\n  3:3  warning  a  b\n  4:9  warning  c  d\n\n/x/y.ts\n  9:1  warning  e  f\n';
  assert.deepEqual(plantedLines(stylish), [3, 4]);
  assert.deepEqual(
    plantedLines('\x1b[36m./__planted_lint__.ts\x1b[39m:\x1b[33m5\x1b[39m:3 x\n/x/y.ts:7:1'),
    [5],
  );
});

test('a test runner that ran no tests fails, whatever it exits with', () => {
  const run = (id, cold) => ({ id, version: '1', commands: { repo: { cold } } });
  const cat = {
    incumbent: 'ran',
    parity: { kind: 'exit', tests: true },
    contenders: [
      run('ran', 'echo "Test Files  2 passed"; echo "Tests  14 passed"'),
      run('node', 'echo "ℹ pass 14"'),
      run('empty', 'echo "ℹ pass 0"'),
      run('silent', 'true'),
    ],
  };
  const records = inRepo((dir) => parity(cat, repoCorpus, dir));
  assert.deepEqual(
    records.map((r) => [r.contender, r.pass, r.tests]),
    [
      ['ran', true, 14],
      ['node', true, 14],
      ['empty', false, 0],
      ['silent', false, 0],
    ],
  );
});

test('a coverage tool whose line coverage is over 2 points off the incumbent is not ranked', () => {
  // Each tool names the same file its own way; `hit` of its 100 lines ran.
  const tool = (id, file, hit) => ({
    id,
    version: '1',
    commands: {
      repo: {
        cold: `mkdir -p .bench-out && printf 'SF:${file}\\nLF:100\\nLH:${hit}\\nend_of_record\\nSF:only-${id}.ts\\nLF:900\\nLH:0\\nend_of_record\\n' > .bench-out/lcov.info; echo '9 pass'`,
      },
    },
  });
  const cat = {
    incumbent: 'base',
    parity: { kind: 'exit', tests: true, lcov: 2 },
    contenders: [
      tool('base', 'src/a.ts', 99),
      tool('close', 'packages/x/src/a.ts', 97),
      tool('far', '/abs/packages/x/src/a.ts', 96),
      { id: 'none', version: '1', commands: { repo: { cold: "echo '9 pass'" } } },
    ],
  };
  const records = inRepo((dir) => parity(cat, repoCorpus, dir));
  assert.deepEqual(
    records.map((r) => [r.contender, r.pass, r.linePct]),
    [
      ['base', true, 99],
      ['close', true, 97],
      ['far', false, 96],
      ['none', false, null],
    ],
  );
});

test('a browser test tool must fail the planted test, not just pass the clean ones', () => {
  const tool = (id, cold) => ({ id, version: '1', commands: { repo: { cold } } });
  const cat = {
    incumbent: 'honest',
    parity: { kind: 'exit', plant: true },
    contenders: [
      tool('honest', 'test -z "$BENCH_PLANT"'),
      tool('blind', 'true'),
      tool('broken', 'false'),
    ],
  };
  const records = inRepo((dir) => parity(cat, repoCorpus, dir));
  assert.deepEqual(
    records.map((r) => [r.contender, r.pass, r.plantCaught]),
    [
      ['honest', true, true],
      ['blind', false, false],
      ['broken', false, true],
    ],
  );
});

// Six one-tool categories and two stacks; `lint` commands are keyed by rule set, as the real ones are.
function fakeStacks(bad = 'true') {
  const cats = PIPELINE.map((category) => {
    const tool = (id, cold) => ({
      id,
      name: id,
      version: '1',
      commands: { [category === 'lint' ? 'syntax' : 'repo']: { cold } },
    });
    return { category, contenders: [tool('good', 'true'), tool('other', bad)] };
  });
  const steps = Object.fromEntries(PIPELINE.map((s) => [s, 'good']));
  const about = { description: 'd', unique: 'u', incremental: 'yes', gaps: [] };
  const cat = {
    category: 'pipeline',
    incumbent: 'classic',
    parity: { kind: 'pipeline' },
    contenders: [
      { ...about, id: 'classic', name: 'Classic', steps },
      { ...about, id: 'mixed', name: 'Mixed', steps: { ...steps, format: 'other' } },
    ],
  };
  const known = cats.flatMap((c) =>
    c.contenders.map((x) => ({
      category: c.category,
      corpus: repoCorpus.id,
      contender: x.id,
      ...(c.category === 'lint' && { set: 'syntax' }),
      pass: true,
    })),
  );
  return { cat, cats, known };
}

test('a stack naming an unknown tool, or borrowing a step without saying why, is refused', () => {
  const { cat, cats } = fakeStacks();
  const errs = () => validate([...cats, cat], [], []).filter((e) => e.startsWith('pipeline/'));
  assert.deepEqual(errs(), []);
  cat.contenders[1].steps.test = 'nope';
  cat.contenders[1].borrowed = { lint: '' };
  assert.deepEqual(errs(), [
    'pipeline/mixed: test: nope is not a contender in test',
    'pipeline/mixed: lint: * without a footnote',
  ]);
});

test('a stack passes only if every step passed on its own page and all six pass in a row', () => {
  const { cat, cats, known } = fakeStacks('false');
  const run = (k) =>
    inRepo((dir) => stackParity(cat, repoCorpus, dir, cats, k)).map((r) => [
      r.contender,
      r.pass,
      r.failed ?? r.unproven,
    ]);
  assert.deepEqual(run(known), [
    ['classic', true, undefined],
    ['mixed', false, 'format'],
  ]);
  assert.deepEqual(run(known.filter((p) => p.category !== 'lint'))[0], [
    'classic',
    false,
    ['lint'],
  ]);
});

test('only the format step sees the reformatted tree, with file times that keep warm caches valid', () => {
  const { cat, cats, known } = fakeStacks();
  const use = (step, repo) => {
    cats.find((c) => c.category === step).contenders[0].commands = { repo };
  };
  const unchanged = 'test ! a.ts -nt .bench-cache/ran';
  use('format', {
    write: 'echo "// formatted" >> a.ts',
    cold: 'grep -q formatted a.ts',
    warm: `grep -q formatted a.ts && ${unchanged}`,
  });
  use('test', {
    cold: '! grep -q formatted a.ts && touch .bench-cache/ran',
    warm: `! grep -q formatted a.ts && ${unchanged}`,
  });
  const [r] = inRepo((dir) => {
    writeFileSync(join(dir, 'a.ts'), 'export {};\n');
    execFileSync('git', ['add', 'a.ts'], { cwd: dir });
    return stackParity(cat, repoCorpus, dir, cats, known);
  });
  assert.deepEqual([r.pass, r.failed], [true, undefined]);
});

test("a stack starts without the last one's lockfile, hides its caches from linters, and fails when its own lock step does", () => {
  const { cat, cats, known } = fakeStacks();
  const use = (step, repo) => {
    const key = step === 'lint' ? 'syntax' : 'repo';
    cats.find((c) => c.category === step).contenders[0].commands = { [key]: repo };
  };
  const run = () =>
    inRepo((dir) => {
      writeFileSync(join(dir, 'last-stack.lock'), '');
      return stackParity(cat, repoCorpus, dir, cats, known)[0];
    });
  use('install', {
    lock: 'test ! -f last-stack.lock && touch own.lock',
    cold: 'test -f own.lock && mkdir -p .bench-cache/pm && touch .bench-cache/pm/dep.ts',
  });
  use('lint', { cold: 'test -z "$(git ls-files -o --exclude-standard .bench-cache)"' });
  const clean = run();
  assert.deepEqual([clean.pass, clean.failed], [true, undefined]);
  use('install', { lock: 'false', cold: 'true' });
  const locked = run();
  assert.deepEqual([locked.pass, locked.failed], [false, 'install']);
});

test("a stack's total is one real round, so its steps add up to it", () => {
  assert.equal(medianRound([{ total: 9 }, { total: 1 }, { total: 4 }]).total, 4);
  const { cat, cats } = fakeStacks('sleep 0.05');
  const ok = new Set(['classic', 'mixed']);
  const rows = inRepo((dir) => timeStacks(cat, repoCorpus, dir, 2, cats, ok));
  assert.equal(rows.length, 2);
  const result = { category: 'pipeline', corpus: repoCorpus.id, file: 'f', rows };
  const passes = rows.map((r) => ({ ...result, contender: r.contender, pass: true }));
  assert.deepEqual(
    validate([...cats, cat], [result], passes).filter((e) => e.startsWith('f:')),
    [],
  );
  rows[0].steps.test.cold += 1;
  assert.match(validate([...cats, cat], [result], passes).join(), /cold steps add up to/);
});

test('a row timed on a rule set needs a passing record for that set', () => {
  const cat = categories().find((c) => c.category === 'lint');
  const eslint = cat.contenders.find((x) => x.id === 'eslint');
  const row = (set) => ({ contender: 'eslint', version: eslint.version, set });
  const errs = validate(
    [cat],
    [{ file: 'f', category: 'lint', corpus: 'burgee', rows: [row('syntax'), row('typed'), row()] }],
    [{ category: 'lint', corpus: 'burgee', contender: 'eslint', set: 'syntax', pass: true }],
  );
  assert.equal(errs.length, 2, errs.join('\n'));
  assert.match(errs[0], /typed.*without a passing parity record/);
  assert.match(errs[1], /no rule set/);
});

test('a command that outlives the cap is killed and fails', () => {
  const t = Date.now();
  const r = execFileSync(
    process.execPath,
    [
      '-e',
      `import(${JSON.stringify(new URL('./run.mjs', import.meta.url).href)}).then((m) => console.log(m.sh('sleep 30', '.').status === 0 ? 'ok' : 'killed'))`,
    ],
    { env: { ...process.env, BENCH_CMD_TIMEOUT: '1' }, encoding: 'utf8' },
  );
  assert.equal(r.trim(), 'killed');
  assert.ok(Date.now() - t < 25_000, 'killed near the cap, not after sleep finished');
});

test('a test runner whose warm run executes no tests fails parity', () => {
  const cat = {
    category: 'test',
    incumbent: 'full',
    parity: { kind: 'exit', tests: true },
    contenders: [
      { id: 'full', commands: { repo: { cold: 'echo 3 passed', warm: 'echo 3 passed' } } },
      { id: 'skips', commands: { repo: { cold: 'echo 3 passed', warm: 'echo no tests' } } },
    ],
  };
  const records = inRepo((dir) => parity(cat, repoCorpus, dir));
  assert.deepEqual(
    records.map((r) => r.pass),
    [true, false],
  );
});

test('a warm run finds the cache its own command fills, even when the cold run skips the cache', () => {
  const cat = {
    category: 'fake',
    contenders: [
      {
        id: 'cached',
        version: '1',
        incremental: 'yes',
        commands: {
          repo: {
            cold: 'true',
            warm: 'test -f .bench-cache/c || { touch .bench-cache/c; exit 1; }',
          },
        },
      },
    ],
  };
  const rows = inRepo((dir) => time(cat, repoCorpus, dir, 1, undefined, new Set(['cached'])));
  assert.ok(rows[0].warm, 'the timed warm run was the one that filled the cache');
});

test("a tool that rewrites another's lockfile does not cost it its rounds", () => {
  const own = { lock: 'echo yarn > yarn.lock', cold: 'grep -q yarn yarn.lock' };
  const cat = {
    category: 'fake',
    reset: 'true',
    locks: ['yarn.lock'],
    contenders: [
      { id: 'npm', version: '1', commands: { repo: { cold: 'echo npm > yarn.lock' } } },
      { id: 'yarn', version: '1', commands: { repo: own } },
    ],
  };
  const rows = inRepo((dir) => time(cat, repoCorpus, dir, 1, undefined, new Set(['npm', 'yarn'])));
  assert.ok(rows.find((r) => r.contender === 'yarn')?.cold);
  const install = categories().find((c) => c.category === 'install');
  assert.ok(install.locks.includes('yarn.lock'));
});

test('moon takes only folders with a package.json as projects, not packages/.gitkeep', () => {
  const yml = readFileSync(join(import.meta.dirname, 'fixtures/moon/workspace.yml'), 'utf8');
  assert.match(yml, /^ {2}- 'packages\/\*\/package\.json'$/m);
});

test('moon gets the package links it does not infer from version ranges', () => {
  const moonDir = join(import.meta.dirname, 'fixtures/moon');
  const links = inRepo((dir) => {
    const pkg = (d, json) => {
      mkdirSync(join(dir, 'packages', d), { recursive: true });
      writeFileSync(join(dir, 'packages', d, 'package.json'), JSON.stringify(json));
    };
    pkg('core', { name: '@x/core' });
    pkg('app', { name: 'app', dependencies: { '@x/core': '^1.2.0', chalk: '^5.0.0' } });
    execFileSync('node', [join(moonDir, 'projects.mjs')], { cwd: dir });
    return ['core', 'app'].map((d) => readFileSync(join(dir, 'packages', d, 'moon.yml'), 'utf8'));
  });
  assert.deepEqual(links, ['dependsOn: []\n', 'dependsOn: ["core"]\n']);
  // Without "hash" moon answers a dependent from cache after its dependency was rebuilt.
  const graph = readFileSync(join(moonDir, 'tasks/all.yml'), 'utf8');
  const deps = graph.split('\n').filter((l) => l.includes('target:'));
  assert.equal(deps.length, 5);
  for (const d of deps) assert.match(d, /cacheStrategy: 'hash'/);
  const moon = cats.find((c) => c.category === 'tasks').contenders.find((c) => c.id === 'moon');
  for (const cmd of Object.values(moon.commands.repo)) assert.match(cmd, /moon\/projects\.mjs/);
});

test("git ignores no category's results, so publishing cannot drop a page", () => {
  const files = cats.flatMap((c) =>
    ['parity', 'results/ci'].map((d) => `${d}/${c.category}/x.json`),
  );
  const r = spawnSync('git', ['check-ignore', '--no-index', ...files], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  });
  assert.equal(r.stdout, '');
  assert.equal(r.status, 1); // 1: none ignored; 128: git failed
});

test('every one-file edit is new, so a runner that caches by content has to rebuild', () => {
  const cat = {
    category: 'fake',
    contenders: [
      {
        id: 'cas',
        version: '1',
        commands: { repo: { cold: 'sleep 0.2', warm: 'cat a.ts >> seen' } },
      },
    ],
  };
  const corpus = { ...repoCorpus, editFile: 'a.ts' };
  const seen = inRepo((dir) => {
    writeFileSync(join(dir, 'a.ts'), 'x\n');
    execFileSync('git', ['add', '.'], { cwd: dir });
    const [row] = time(cat, corpus, dir, 3, undefined, new Set(['cas']));
    assert.ok(
      row.cold.median >= 0.2 && row.cold.median < 5,
      `timed in seconds: ${row.cold.median}`,
    );
    return readFileSync(join(dir, 'seen'), 'utf8');
  });
  const edits = seen.match(/__benchEdit = \d+/g);
  assert.equal(edits.length, 3);
  assert.equal(new Set(edits).size, 3);
});

test('the install reset undoes what the last tool did to tracked files', () => {
  const { reset } = categories().find((c) => c.category === 'install');
  inRepo((dir) => {
    const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
    mkdirSync(join(dir, 'vendor/node_modules/a'), { recursive: true });
    writeFileSync(join(dir, 'vendor/node_modules/a/index.js'), '1');
    writeFileSync(join(dir, 'package.json'), '{}');
    git('add', '-f', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
    writeFileSync(join(dir, 'package.json'), '{"reformatted":true}');
    mkdirSync(join(dir, 'node_modules/b'), { recursive: true });
    sh(reset, dir);
    assert.equal(git('status', '--short'), '');
    assert.ok(!existsSync(join(dir, 'node_modules')));
  });
});

test('a command name two pinned packages share belongs to the tool being measured', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bins-'));
  try {
    for (const p of ['typescript', 'typescript-6']) {
      mkdirSync(join(dir, 'node_modules', p), { recursive: true });
      writeFileSync(join(dir, 'node_modules', p, 'package.json'), '{"bin":{"tsc":"./bin/tsc"}}');
    }
    mkdirSync(join(dir, 'node_modules/.bin'));
    symlinkSync('../typescript-6/bin/tsc', join(dir, 'node_modules/.bin/tsc'));
    linkBins(dir, ['typescript']);
    assert.equal(readlinkSync(join(dir, 'node_modules/.bin/tsc')), '../typescript/bin/tsc');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a command that times itself is reported by its own numbers, not its wall time', () => {
  const self = 'sleep 0.3; echo "BENCH_S 1.5"; echo "BENCH_EDIT_S 0.128"; echo "BENCH_RSS_MB 101"';
  const { s, editS, rssMB } = timeOnce(self, '.');
  assert.deepEqual({ s, editS, rssMB }, { s: 1.5, editS: 0.128, rssMB: 101 });
  assert.equal(timeOnce('true', '.').editS, null);
});

test('a language server is timed on the error it reports, and one that stays silent fails', () => {
  const server = (id, arg = '') => ({
    id,
    commands: {
      types: {
        cold: `BENCH_LSP_LIMIT_S=2 node {fixtures}/lsp-driver.mjs {editFile} node {fixtures}/lsp-fake.mjs ${arg}`,
      },
    },
  });
  const cat = {
    category: 'fake',
    parity: { kind: 'lsp', sets: { types: { title: 'Types' } } },
    contenders: [server('answers'), server('silent', 'silent')],
  };
  inRepo((dir) => {
    writeFileSync(join(dir, 'a.ts'), 'export {};\n');
    execFileSync('git', ['add', '.'], { cwd: dir });
    const corpus = { ...repoCorpus, editFile: 'a.ts' };
    assert.deepEqual(
      parity(cat, corpus, dir).map((r) => [r.set, r.contender, r.pass]),
      [
        ['types', 'answers', true],
        ['types', 'silent', false],
      ],
    );
    const [row] = time(cat, corpus, dir, 2, 'types', new Set(['answers']));
    assert.equal(row.oneFile.n, 2); // the edits the driver timed, not two more server starts
    assert.ok(row.oneFile.median < row.cold.median);
  });
});

test("an emitter passes a set only when it writes every listed file in that set's formats", () => {
  const writes = (...names) => ({
    cold: `mkdir -p .bench-out/src; ${names.map((n) => `echo x > .bench-out/src/${n}`).join('; ')}`,
  });
  const cat = {
    category: 'fake',
    files: ['*.ts'],
    parity: { kind: 'emitted', sets: { js: { ext: ['.js'] }, dts: { ext: ['.js', '.d.ts'] } } },
    contenders: [
      {
        id: 'both',
        commands: { js: writes('a.js', 'b.js'), dts: writes('a.js', 'b.js', 'a.d.ts', 'b.d.ts') },
      },
      { id: 'skips-one', commands: { js: writes('a.js') } },
      { id: 'no-types', commands: { dts: writes('a.js', 'b.js') } },
    ],
  };
  const records = inRepo((dir) => {
    mkdirSync(join(dir, 'src'));
    for (const f of ['a.ts', 'b.ts']) writeFileSync(join(dir, 'src', f), 'export {}');
    execFileSync('git', ['add', '.'], { cwd: dir });
    return parity(cat, repoCorpus, dir);
  });
  assert.deepEqual(
    records.map((r) => [r.set, r.contender, r.pass]),
    [
      ['js', 'both', true],
      ['js', 'skips-one', false],
      ['dts', 'both', true],
      ['dts', 'no-types', false],
    ],
  );
});

test('an install tool starts from an empty tree, with its lockfile made off the clock', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'install-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir });
  try {
    git('init', '-q');
    writeFileSync(join(dir, 'package.json'), '{"dependencies":{"a":"1"}}');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
    const cat = {
      category: 'install',
      incumbent: 'good',
      reset: 'rm -rf node_modules',
      parity: { kind: 'exit', probe: 'node {fixtures}/deps-installed.mjs' },
      contenders: [
        // Needs its own lockfile, and refuses a tree another tool left behind.
        {
          id: 'good',
          commands: {
            repo: {
              lock: 'touch good.lock',
              cold: 'test -f good.lock && test ! -d node_modules && mkdir -p node_modules/a && echo {} > node_modules/a/package.json',
            },
          },
        },
        { id: 'does-nothing', commands: { repo: { cold: 'true' } } },
      ],
    };
    const said = t.mock.method(console, 'error', () => {});
    const records = parity(cat, { id: 't', mode: 'repo', targets: [] }, dir);
    assert.deepEqual(
      records.map((r) => [r.contender, r.pass]),
      [
        ['good', true],
        ['does-nothing', false],
      ],
    );
    // A CI log must say why a tool is missing from the page.
    assert.equal(said.mock.callCount(), 1);
    assert.match(said.mock.calls[0].arguments[0], /does-nothing: exited 1\n[^]*not installed/);
    // Cold, warm: each starts without node_modules, or `good` would exit 1 and lose the round.
    const rows = time(
      cat,
      { id: 't', mode: 'repo', targets: [] },
      dir,
      2,
      undefined,
      new Set(['good']),
    );
    assert.equal(rows[0].cold.n, 2);
    assert.equal(rows[0].warm.n, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("deno's lockfile is made with no other tool's lockfile in sight, and puts them back", () => {
  const dir = mkdtempSync(join(tmpdir(), 'deno-'));
  try {
    const others = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock'];
    for (const f of others) writeFileSync(join(dir, f), f);
    const seen = `deno() { ls ${others.join(' ')} 2>/dev/null; touch deno.lock; }`;
    const install = categories().find((c) => c.category === 'install');
    const { lock } = install.contenders.find((x) => x.id === 'deno-install').commands.repo;
    const r = sh(`${seen}; ${lock}`, dir);
    assert.deepEqual([r.status, r.stdout], [0, '']);
    for (const f of [...others, 'deno.lock']) assert.ok(existsSync(join(dir, f)), f);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a file the incumbent cannot parse is left out for every formatter', () => {
  const dir = mkdtempSync(join(tmpdir(), 'files-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir });
  try {
    git('init', '-q');
    for (const f of ['a.ts', 'broken.ts', 'ugly.ts']) writeFileSync(join(dir, f), 'x\n');
    git('add', '.');
    const unreadable =
      // Prettier colours the word "error" on CI.
      "printf '[\\033[31merror\\033[39m] broken.ts: SyntaxError: Unexpected token (1:1)\\n[warn] ugly.ts\\n'; exit 2";
    writeFileList({ files: ['*.ts'], unreadable }, dir);
    assert.equal(readFileSync(join(dir, '.bench-files'), 'utf8'), 'a.ts\nugly.ts\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a linter that only found problems has not crashed', () => {
  const { contenders } = categories().find((c) => c.category === 'lint');
  for (const x of contenders) assert.deepEqual(x.okExit, [0, 1], x.id);
});

test('timing goes ahead when the incumbent passes any one rule set', () => {
  const rec = (set, contender, pass) => ({ set, contender, pass });
  const cat = { incumbent: 'eslint' };
  assert.equal(incumbentPassed(cat, [rec('a', 'eslint', true), rec('b', 'eslint', false)]), true);
  assert.equal(incumbentPassed(cat, [rec('a', 'eslint', false), rec('a', 'x', true)]), false);
});

test('a formatter is compared with the incumbent output, only on the listed files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'parity-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir });
  try {
    git('init', '-q');
    mkdirSync(join(dir, 'vendor'));
    writeFileSync(join(dir, 'a.ts'), 'a\n');
    writeFileSync(join(dir, 'b.ts'), 'b\n');
    writeFileSync(join(dir, 'vendor/broken.ts'), '{\n');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
    // Each "formatter" rewrites every listed file with its own style; {fixtures} must expand.
    const fmt = (id, style) => ({
      id,
      version: '1',
      commands: {
        repo: {
          cold: 'true',
          write: `test -f {fixtures}/hello.ts && for f in {files}; do echo ${style} > $f; done`,
        },
      },
    });
    const cat = {
      incumbent: 'prettier',
      files: ['*.ts', ':!:vendor/**'],
      parity: { kind: 'share-identical' },
      contenders: [fmt('prettier', 'P'), fmt('same', 'P'), fmt('other', 'O')],
    };
    const records = parity(cat, { mode: 'repo', targets: ['.'] }, dir);
    assert.deepEqual(
      records.map((r) => [r.contender, r.pass, r.identicalShare]),
      [
        ['prettier', true, 1],
        ['same', true, 1],
        ['other', true, 0],
      ],
    );
    assert.equal(readFileSync(join(dir, 'vendor/broken.ts'), 'utf8'), '{\n'); // never handed to a formatter
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a timed command reaches the inner shell unexpanded, so a file list stays one command', () => {
  const r = timeOnce(`printf '%s,' $(printf 'a\\nb\\n')`, tmpdir());
  assert.equal(r.status, 0);
  assert.ok(r.out.startsWith('a,b,'), r.out);
});

test('CI runs every category once per corpus, from a clean tree, with install then pipeline last', () => {
  const wf = readFileSync(
    join(import.meta.dirname, '../../.github/workflows/typescript-benchmarks.yml'),
    'utf8',
  );
  const jobs = [...wf.matchAll(/^ +- '([a-z ]+)'$/gm)].map((m) => m[1].split(' '));
  assert.deepEqual(
    jobs.flat().sort(),
    categories()
      .map((c) => c.category)
      .sort(),
  );
  // Two runs on one day must not push to the same results branch.
  assert.match(wf, /^ +branch: bench\/typescript-.*\$\{\{ github\.run_id \}\}/m);
  const last = jobs.find((j) => j.includes('install'));
  assert.deepEqual(last.slice(-2), ['install', 'pipeline']);
  // The pipeline reads the parity its steps earned in the same job; task runners are not a step.
  assert.ok(PIPELINE.every((c) => last.includes(c)));
  // A corpus may track the file being removed (VS Code does), so the restore comes after it.
  const [, loop] = wf.match(/for c in \$CATEGORIES; do\n([\s\S]*?)\n +node /);
  assert.ok(
    loop.indexOf('rm -f ../corpus/pnpm-workspace.yaml') <
      loop.indexOf('git -C ../corpus checkout -q -- .'),
  );
  assert.ok(loop.includes('rm -f ../corpus/pnpm-workspace.yaml'));
  // Inside this repo, Yarn takes our package.json for the corpus's project root and refuses.
  assert.match(wf, /git init -q \.\.\/corpus && cd \.\.\/corpus/);
  assert.ok([...wf.matchAll(/--dir (\S+)/g)].every((m) => m[1] === '../corpus'));
});

test('the one-file edit goes into a module, never a barrel a build may check', () => {
  for (const c of corpora().filter((c) => c.mode === 'build'))
    assert.doesNotMatch(c.editFile, /\/index\.ts$/, c.id);
});

test('output size counts only JavaScript and flags output that does not parse', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bench-out-'));
  try {
    assert.equal(outputSize(dir), null);
    writeFileSync(join(dir, 'a.js'), 'export const a = 1;\n');
    writeFileSync(join(dir, 'a.js.map'), '{}');
    const ok = outputSize(dir);
    assert.equal(ok.rawBytes, 20);
    assert.ok(ok.gzipBytes > 0);
    assert.equal(ok.parses, true);
    writeFileSync(join(dir, 'b.mjs'), 'export const = ;');
    assert.equal(outputSize(dir).parses, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
