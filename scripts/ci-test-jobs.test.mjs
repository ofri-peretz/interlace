// The shape that keeps `test (lock + unit)` and `e2e kit (selftest)` under three minutes without
// letting either go green on less than before (.github/workflows/ci.yml).
//
//   node --test scripts/ci-test-jobs.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { filters, REGISTRY_READS } from './build-affected.mjs';
import { uncovered } from './ui-coverage-join.mjs';
import { needsAll, readers, trim } from './ui-test-affected.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const ci = read('.github/workflows/ci.yml');
const e2eKit = read('.github/workflows/e2e-kit.yml');
const job = (id, from = ci) =>
  from.split(/\n {2}(?=[\w-]+:\s*\n)/).find((j) => j.startsWith(`${id}:`)) ?? '';

test('the required check reports whatever its halves did, and passes only when both did', () => {
  const gate = job('test');
  assert.match(gate, /name: test \(lock \+ unit\)\n/);
  assert.match(gate, /needs: \[test-gates, test-ui\]\n/);
  // Skipped, which counts as passed, only when both passed and left no coverage to hold.
  assert.match(
    gate,
    /if: >-\n +\$\{\{ always\(\) && !\(needs\.test-gates\.result == 'success' && needs\.test-ui\.result == 'success'\n +&& needs\.test-ui\.outputs\.coverage == 'none'\) \}\}\n/,
  );
  assert.match(job('test-ui'), /coverage: \$\{\{ steps\.tests\.outputs\.coverage \}\}\n/);
  assert.match(
    read('scripts/ui-test-affected.mjs'),
    /if \(!measured && process\.env\.GITHUB_OUTPUT\)\n +appendFileSync\(process\.env\.GITHUB_OUTPUT, 'coverage=none\\n'\);/,
  );
  assert.match(gate, /GATES: \$\{\{ needs\.test-gates\.result \}\}/);
  assert.match(gate, /UI: \$\{\{ needs\.test-ui\.result \}\}/);
  assert.match(gate, /run: '\[\[ "\$GATES" == success && "\$UI" == success \]\]'/);
  assert.doesNotMatch(gate, /continue-on-error|\n {8}if:/);
});

test('the two halves run every workspace test once between them', () => {
  assert.match(
    job('test-ui'),
    /fetch-depth: 2\n[\s\S]*id: tests\n +run: node scripts\/ui-test-affected\.mjs \$\{\{ matrix\.shard \}\}\/2\n/,
  );
  assert.match(job('test-ui'), /shard: \[1, 2\]\n/);
  assert.match(
    job('test-gates'),
    /run: npm run build -- --filter=@interlace\/ui --filter=interlace-ui\n +- run: npm test -- --only --filter='!@interlace\/ui'\n/,
  );
  // The site build the gates job leaves out is this job's.
  assert.match(job('build'), /fetch-depth: 2\n[\s\S]*run: node scripts\/build-affected\.mjs\n/);
  for (const id of ['test-gates', 'test-ui']) {
    assert.doesNotMatch(job(id), /continue-on-error|\n {4}if:|\n {4}needs:/, id);
    assert.match(job(id), /npm run generate --workspace=registry/, id);
  }
});

test('ui coverage is held at 100 over both shards, not waived with them', () => {
  assert.match(job('test-ui'), /coverage\/coverage-final\.json\n +if-no-files-found: error/);
  const gate = job('test');
  assert.match(gate, /pattern: ui-coverage-\*\n/);
  assert.match(
    gate,
    /run: node scripts\/ui-coverage-join\.mjs ui-coverage\/ui-coverage-\{1,2\}\/coverage-final\.json\n/,
  );
  assert.doesNotMatch(gate, /coverage\.thresholds/);
  assert.match(
    read('packages/ui/vitest.config.ts'),
    /thresholds: \{ lines: 100, statements: 100, functions: 100, branches: 100 \}/,
  );
});

test('the joined coverage names what no shard ran, and refuses reports it cannot join', () => {
  const at = (line) => ({ start: { line }, end: { line } });
  const report = (s, f, b) => ({
    'a.ts': {
      statementMap: { 0: at(1), 1: at(2) },
      fnMap: { 0: { loc: at(3) } },
      branchMap: { 0: { loc: at(4), locations: [at(4), at(5)] } },
      s: { 0: s[0], 1: s[1] },
      f: { 0: f },
      b: { 0: b },
    },
  });
  assert.deepEqual(uncovered([report([1, 0], 0, [0, 2]), report([0, 1], 1, [1, 0])]), []);
  assert.deepEqual(uncovered([report([1, 0], 0, [1, 0]), report([1, 0], 0, [1, 0])]), [
    'a.ts:2 statement',
    'a.ts:3 fn',
    'a.ts:5 branch',
  ]);
  const whole = report([1, 1], 1, [1, 1]);
  assert.throws(() => uncovered([whole]), /every shard's report/);
  assert.throws(() => uncovered([{}, {}]), /name no file/);
  assert.deepEqual(uncovered([null, null]), []);
  assert.throws(() => uncovered([null, whole]), /whether code changed/);
  assert.throws(() => uncovered([whole, {}]), /disagree/);
  assert.throws(() => uncovered([whole, { ...whole, 'b.ts': whole['a.ts'] }]), /different files/);
});

test('a pull request runs the ui tests it can reach, and all of them when that cannot be told', () => {
  const here = () => true;
  assert.equal(needsAll([], here), true);
  for (const file of [
    'package-lock.json',
    'packages/ui/vitest.config.ts',
    'packages/ui/__tests__/setup-shared-dom.ts',
    '.github/workflows/ci.yml',
  ])
    assert.equal(needsAll(['docs/a.md', file], here), true, file);
  assert.equal(
    needsAll(['packages/ui/src/a.ts'], () => false),
    true,
  );
  assert.equal(needsAll(['packages/ui/src/a.ts', 'docs/a.md'], here), false);
  // This one reads sources through node:fs and imports none of them.
  assert.ok(readers().includes('packages/ui/__tests__/breakpoints-lock.test.ts'));
  assert.deepEqual(trim({ '/a.ts': 1, '/b.ts': 2 }, ['/b.ts']), { '/b.ts': 2 });
  assert.equal(trim({ '/a.ts': 1 }, ['/b.ts']), null);
});

// The key itself is tested where the action lives: ofri-peretz/ts-monorepo-ci, .github/workflows/ci.yml.
test('both suites install through the shared setup action, pinned, with its cache on', () => {
  for (const id of ['test-gates', 'test-ui', 'e2e-kit-selftest']) {
    const body = job(id, id === 'e2e-kit-selftest' ? e2eKit : ci);
    assert.match(body, /uses: \.\/\.github\/actions\/install\n/, id);
    assert.doesNotMatch(body, /npm ci/, id);
  }
  const action = read('.github/actions/install/action.yml');
  assert.match(action, /uses: ofri-peretz\/ts-monorepo-ci\/setup@[0-9a-f]{40} #/);
  assert.doesNotMatch(action, /node-modules-cache|npm (ci|install)\b(?!`)/);
});

test('the e2e selftest uses every core and pulls its image while it installs', () => {
  assert.match(
    read('packages/e2e/selftest/playwright.config.ts'),
    /workers: process\.env\.CI \? '100%'/,
  );
  assert.doesNotMatch(read('packages/e2e/selftest/ratchet.spec.ts'), /mode: 'serial'/);
  assert.match(
    read('packages/e2e/selftest/inner.config.ts'),
    /\.results-inner\/\$\{process\.env\.SCENARIO\}/,
  );
  const e2e = job('e2e-kit-selftest', e2eKit);
  assert.ok(e2e.indexOf('selftest-docker.sh --pull') < e2e.indexOf('actions/install'));
  assert.match(e2e, /run: bash packages\/e2e\/scripts\/selftest-docker\.sh\n/);
});

test('the checks a pull request can skip still run every night, and on their own sources', () => {
  const nightly = read('.github/workflows/ci-nightly.yml');
  const own = {
    'e2e-kit': ['packages/e2e/**'],
    'registry-install': ['apps/registry/**', 'packages/ui/**', 'packages/cli/**'],
  };
  for (const [name, sources] of Object.entries(own)) {
    assert.ok(
      nightly.includes(`uses: ./.github/workflows/${name}.yml\n`),
      `${name} left the night`,
    );
    const workflow = read(`.github/workflows/${name}.yml`);
    assert.match(workflow, /^ {2}workflow_call:/m, name);
    for (const path of [...sources, `.github/workflows/${name}.yml`])
      assert.ok(workflow.includes(`      - '${path}'\n`), `${name} ignores ${path}`);
    for (const path of ['.github/actions/install/**', 'package-lock.json', '.nvmrc'])
      assert.ok(!workflow.includes(`      - '${path}'\n`), `${name} runs for ${path} by day`);
  }
  assert.match(read('.github/workflows/registry-install.yml'), /^ {6}- '\.browserslistrc'/m);
});

test('the package and registry checks run in the shared job, each despite another failing', () => {
  // Comments out first: they name these scripts too.
  const steps = job('typecheck')
    .replace(/^ *#.*$/gm, '')
    .split('\n      - ');
  for (const run of [
    'apps/registry/scripts/check-no-generated-output.mjs',
    'scripts/require-changeset.mjs',
    'npm run generate --workspace=registry',
    'apps/registry/scripts/build-registry.mjs --check',
    'apps/registry/scripts/validate-registry.mjs',
    'apps/registry/scripts/build-tokens.mjs --check',
    'npm run versions:check',
    'npm run changelog:check --workspace=registry',
    'scripts/package-contract.mjs --base',
    'scripts/package-contract.mjs --all',
  ]) {
    const step = steps.find((s) => s.includes(run));
    assert.ok(step, `the shared job no longer runs ${run}`);
    assert.match(step, /\n {8}if: \$\{\{ !cancelled\(\)/, run);
  }
});

test('no job in ci.yml installs from scratch', () => {
  assert.match(ci, /uses: \.\/\.github\/actions\/install\n/);
  assert.doesNotMatch(ci, /^ +(- )?run: npm (ci|install)\b/m);
});

test('types, lint, guidance, intents and dependencies share one runner and all still run', () => {
  const shared = job('typecheck');
  for (const run of [
    'npx --no turbo run lint:oxlint --affected --output-logs=new-only',
    'npm run typecheck',
    'npm run lint:guidance',
    'npm run intent:check',
    'npm run third-parties',
  ]) {
    const step = shared.split('\n      - ').find((s) => s.includes(`\n        run: ${run}`));
    assert.ok(step, `the shared job no longer runs ${run}`);
    // Without !cancelled(), one failure would hide the checks after it.
    assert.match(step, /\n {8}if: \$\{\{ !cancelled\(\)/, run);
  }
  assert.match(shared, /fetch-depth: 0\n/);
  assert.match(shared, /TURBO_SCM_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}\n/);
  assert.doesNotMatch(shared, /continue-on-error|\n {4}if:/);
});

test('only pull requests type-check in fast mode, and the setting reaches the checker', () => {
  const steps = job('typecheck').split('\n      - ');
  const setters = steps.filter((s) => s.replace(/^ *#.*$/gm, '').includes('TSRS_FAST'));
  assert.equal(setters.length, 1);
  assert.match(setters[0], /\n {8}if: \$\{\{ github\.event_name == 'pull_request' \}\}\n/);
  assert.ok(
    steps.indexOf(setters[0]) < steps.findIndex((s) => s.includes('run: npm run typecheck')),
    'fast mode is set after the type check',
  );
  assert.equal(ci.match(/TSRS_FAST=/g).length, 1);
  assert.deepEqual(JSON.parse(read('turbo.json')).tasks.typecheck.env, ['TSRS_FAST']);
});

test('the two required lint names fail whenever the shared job did not pass', () => {
  for (const id of ['oxlint', 'eslint']) {
    const gate = job(id);
    assert.match(gate, new RegExp(`name: ${id} \\(affected\\)\\n`));
    assert.match(gate, /needs: \[typecheck\]\n/);
    // always(): without it a failed or cancelled need skips this job, and a skip reads as a pass.
    assert.match(gate, /if: \$\{\{ always\(\) && needs\.typecheck\.result != 'success' \}\}\n/);
    assert.match(gate, /- run: exit 1\n/);
    assert.doesNotMatch(gate, /continue-on-error/);
  }
});

test('the shared git-hook gates run in the shared job, and both required names follow it', () => {
  const shared = job('typecheck');
  // Pinned to a full commit: this step decides two required checks.
  assert.match(shared, /\n {6}- uses: ofri-peretz\/ts-monorepo-ci\/git-hook-gates@[0-9a-f]{40} /);
  assert.ok(shared.indexOf('/git-hook-gates@') < shared.indexOf('actions/install'));
  assert.match(shared, /permissions:\n {6}contents: read\n/);
  for (const [id, name] of [
    ['hookset-check', 'hookset / hookset check'],
    ['hookset-receipts', 'hookset / provedone receipts'],
  ]) {
    const gate = job(id);
    assert.ok(gate.includes(`name: ${name}\n`), id);
    assert.match(gate, /needs: \[typecheck\]\n/);
    assert.match(gate, /if: \$\{\{ always\(\) && needs\.typecheck\.result != 'success' \}\}\n/);
    assert.match(gate, /- run: exit 1\n/);
  }
});

test('a pull request builds what it can change, and everything when that cannot be told', () => {
  const affected = '--filter=...[HEAD^1]';
  assert.deepEqual(filters([]), []);
  assert.deepEqual(filters(['docs/a.md', '.github/workflows/ci.yml']), []);
  assert.deepEqual(filters(['apps/landing/src/a.tsx']), [affected]);
  assert.deepEqual(filters(['.changeset/a.md']), [affected, '--filter=registry']);
});

test('every path the registry scripts read outside their dependencies rebuilds the registry', () => {
  const dir = 'apps/registry/scripts';
  const reads = readdirSync(join(root, dir))
    .filter((f) => f.endsWith('.mjs'))
    .flatMap((f) => [...read(`${dir}/${f}`).matchAll(/REPO_ROOT,\s*'([^']+)'/g)].map((m) => m[1]));
  assert.ok(reads.includes('.changeset'), 'the scan found the reads');
  const known = [...REGISTRY_READS, 'apps/registry/', 'packages/ui/'];
  assert.deepEqual(
    reads.filter(
      (path) => !known.some((k) => `${path}/`.startsWith(k.endsWith('/') ? k : `${k}/`)),
    ),
    [],
  );
});

test('the registry build is never taken from the cache after one of those paths changed', () => {
  const { tasks } = JSON.parse(read('turbo.json'));
  assert.deepEqual(tasks['registry#build'].inputs, [
    '$TURBO_DEFAULT$',
    ...REGISTRY_READS.map((path) => `$TURBO_ROOT$/${path}${path.endsWith('/') ? '**' : ''}`),
  ]);
  assert.deepEqual(tasks['registry#build'].outputs, tasks.build.outputs);
  assert.deepEqual(tasks['registry#build'].dependsOn, tasks.build.dependsOn);
});

test('the required checks that share the typecheck job still run in it, and fail when it fails', () => {
  const host = job('typecheck');
  assert.match(
    host,
    /uses: ofri-peretz\/ts-monorepo-ci\/trigger-guard@[0-9a-f]{40} [^\n]*\n +if: \$\{\{ !cancelled\(\) \}\}\n/,
  );
  assert.match(
    host,
    /if: \$\{\{ !cancelled\(\) && github\.event_name == 'pull_request' \}\}\n +env:\n +BASE: origin\/\$\{\{ github\.base_ref \}\}\n +run: node scripts\/mutation-ratchet\.mjs --check --base "\$BASE"\n/,
  );
  for (const [id, name] of [
    ['trigger-guard', 'trigger-guard'],
    ['mutation-scope', 'mutation / scope'],
  ]) {
    const standIn = job(id);
    assert.ok(standIn.includes(`name: ${name}\n`), id);
    assert.match(standIn, /needs: \[typecheck\]\n/);
    assert.match(standIn, /if: \$\{\{ always\(\) && needs\.typecheck\.result != 'success' \}\}\n/);
    assert.match(standIn, /- run: exit 1\n/);
  }
});
