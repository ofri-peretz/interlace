import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './check-no-private-refs.mjs';

const plant = (w) => `+++ b/x.md\n+see the ${w} board\n`;

test('flags each term on an added line', () => {
  for (const w of ['sna' + 'ppy', 'Web' + 'flow', 'JI' + 'RA', 'E' + 'KS']) {
    assert.equal(scan(plant(w)).length, 1, w);
  }
});
test('ignores removed and context lines, and look-alike words', () => {
  assert.deepEqual(scan('+++ b/x.md\n-sna' + 'ppy\n sna' + 'ppy\n+weeks and seeks\n'), []);
});
