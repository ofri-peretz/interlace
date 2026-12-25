// The shape that keeps `test (lock + unit)` and `e2e kit (selftest)` under three minutes without
// letting either go green on less than before (.github/workflows/ci.yml).
//
//   node --test scripts/ci-test-jobs.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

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
  assert.match(gate, /if: always\(\)\n/);
  assert.match(gate, /GATES: \$\{\{ needs\.test-gates\.result \}\}/);
  assert.match(gate, /UI: \$\{\{ needs\.test-ui\.result \}\}/);
  assert.match(gate, /run: '\[\[ "\$GATES" == success && "\$UI" == success \]\]'/);
  assert.doesNotMatch(gate, /continue-on-error|\n {8}if:/);
});

test('the two halves run every workspace test once between them', () => {
  assert.match(
    job('test-ui'),
    /npm test -- --filter=@interlace\/ui -- --shard=\$\{\{ matrix\.shard \}\}\/2\n/,
  );
  assert.match(job('test-ui'), /shard: \[1, 2\]\n/);
  assert.match(job('test-gates'), /run: npm test -- --filter='!@interlace\/ui'\n/);
  for (const id of ['test-gates', 'test-ui']) {
    assert.doesNotMatch(job(id), /continue-on-error|\n {4}if:|\n {4}needs:/, id);
    assert.match(job(id), /npm run generate --workspace=registry/, id);
  }
});

test('ui coverage is held at 100 over both shards, not waived with them', () => {
  assert.match(job('test-ui'), /--reporter=blob/);
  assert.match(job('test-ui'), /include-hidden-files: true\n +if-no-files-found: error/);
  const gate = job('test');
  assert.match(gate, /pattern: ui-blob-\*\n/);
  assert.match(gate, /working-directory: packages\/ui\n +run: npx vitest run --merge-reports\n/);
  assert.doesNotMatch(gate, /coverage\.thresholds/);
  assert.match(
    read('packages/ui/vitest.config.ts'),
    /thresholds: \{ lines: 100, statements: 100, functions: 100, branches: 100 \}/,
  );
});

// The key itself is tested where the action lives: ofri-peretz/ts-monorepo-ci, .github/workflows/ci.yml.
test('both suites install through the shared setup action, pinned, with its cache on', () => {
  for (const id of ['test', 'test-gates', 'test-ui', 'e2e-kit-selftest']) {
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

test('the four short package and registry checks share one runner and all still run', () => {
  const ci = read('.github/workflows/ci.yml');
  const job = ci.split('\n  packages-and-registry:\n')[1]?.split(/\n {2}[a-z0-9-]+:\n/)[0] ?? '';
  for (const run of [
    'apps/registry/scripts/check-no-generated-output.mjs',
    'scripts/require-changeset.mjs',
    'scripts/package-contract.mjs',
  ])
    assert.ok(job.includes(run), `packages-and-registry no longer runs ${run}`);
  // Without !cancelled(), one failure would hide the checks after it.
  const checks = job
    .split('\n      - ')
    .filter((step) => /\n {8}run: /.test(step) && !step.includes('git fetch'));
  assert.ok(checks.length >= 9, `${checks.length} checks left`);
  for (const step of checks) assert.match(step, /\n {8}if: \$\{\{ !cancelled\(\)/);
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
