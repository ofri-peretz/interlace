import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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

test('an install tool starts from an empty tree, with its lockfile made off the clock', () => {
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
    const records = parity(cat, { id: 't', mode: 'repo', targets: [] }, dir);
    assert.deepEqual(
      records.map((r) => [r.contender, r.pass]),
      [
        ['good', true],
        ['does-nothing', false],
      ],
    );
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

test('the CI loop restores the corpus before each category and runs install last', () => {
  const wf = readFileSync(
    join(import.meta.dirname, '../../.github/workflows/typescript-benchmarks.yml'),
    'utf8',
  );
  const loop = wf.match(/for c in ([a-z ]+); do\n(.*)\n/);
  assert.ok(loop, 'category loop not found');
  assert.equal(loop[1].split(' ').at(-1), 'install');
  assert.match(loop[2], /git -C corpus checkout -q -- \./);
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
