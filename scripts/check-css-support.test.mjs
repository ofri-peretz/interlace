import { test } from 'node:test';
import assert from 'node:assert/strict';
import browserslist from 'browserslist';
import { FEATURES, scan } from './check-css-support.mjs';

test('flags a feature the floor lacks', () => {
  assert.equal(scan('a.css', '.a{ text-wrap: balance }').length, 1);
});
test('passes a supported feature', () => {
  assert.deepEqual(scan('a.css', '.a:has(b){ color: red }'), []);
});
test('every row is a feature id this caniuse-lite knows', () => {
  for (const [, id] of FEATURES) assert.doesNotThrow(() => browserslist('supports ' + id), id);
});
