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
const job = (id) => ci.split(/\n {2}(?=[\w-]+:\s*\n)/).find((j) => j.startsWith(`${id}:`)) ?? '';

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

test('both suites restore node_modules by OS, Node and lockfile, with no fallback key', () => {
  for (const id of ['test', 'test-gates', 'test-ui', 'e2e-kit-selftest']) {
    assert.match(job(id), /uses: \.\/\.github\/actions\/install\n/, id);
    assert.doesNotMatch(job(id), /npm ci/, id);
  }
  const action = read('.github/actions/install/action.yml');
  assert.doesNotMatch(action, /restore-keys/);
  const keys = action.match(/^ +key: .+$/gm) ?? [];
  assert.equal(keys.length, 2, 'one restore, one save');
  for (const key of keys)
    for (const part of [
      'runner.os',
      'steps.node.outputs.node-version',
      "hashFiles('package-lock.json')",
    ])
      assert.ok(key.includes(part), `${key.trim()} leaves out ${part}`);
  assert.match(action, /run: npm ci --no-audit --no-fund\n/);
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
  const e2e = job('e2e-kit-selftest');
  assert.ok(e2e.indexOf('selftest-docker.sh --pull') < e2e.indexOf('actions/install'));
  assert.match(e2e, /run: bash packages\/e2e\/scripts\/selftest-docker\.sh\n/);
});
