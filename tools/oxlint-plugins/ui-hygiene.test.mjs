// node --test tools/oxlint-plugins/ui-hygiene.test.mjs
// Each rule passes its valid fixture and fails its invalid one, through the real oxlint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '__fixtures__', 'ui-hygiene');
const root = path.resolve(dir, '../../../..');
const oxlint = path.join(root, 'node_modules', '.bin', 'oxlint');

function lint(file) {
  const r = spawnSync(
    oxlint,
    ['-c', path.join(dir, '.oxlintrc.json'), '--format=json', path.join(dir, file)],
    {
      encoding: 'utf8',
    },
  );
  const out = JSON.parse(r.stdout || '{"diagnostics":[]}');
  return out.diagnostics.map((d) => d.code);
}

const cases = [
  ['effect-cleanup', 'effect-cleanup.valid.tsx', 'effect-cleanup.invalid.tsx', 2],
  ['no-real-timers', 'no-real-timers.valid.test.ts', 'no-real-timers.invalid.test.ts', 1],
  ['no-trojan-source', 'no-trojan-source.valid.ts', 'no-trojan-source.invalid.ts', 2],
];

for (const [rule, valid, invalid, count] of cases) {
  test(`${rule}: valid fixture is clean`, () => {
    assert.deepEqual(lint(valid), []);
  });
  test(`${rule}: invalid fixture fails`, () => {
    const hits = lint(invalid).filter((c) => c.includes(rule));
    assert.equal(hits.length, count);
  });
}
