import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const script = new URL('third-parties.mjs', import.meta.url).pathname;
const doc = readFileSync(new URL('../docs/third-parties.md', import.meta.url), 'utf8');
const run = (text) => {
  const path = join(mkdtempSync(join(tmpdir(), 'third-parties-')), 'third-parties.md');
  writeFileSync(path, text);
  return spawnSync(process.execPath, [script], { env: { ...process.env, THIRD_PARTIES_DOC: path }, encoding: 'utf8' });
};

test('passes when every interlace dependency is listed', () => {
  const r = run(doc);
  assert.equal(r.status, 0, r.stderr);
});

test('fails on a dependency the inventory does not list', () => {
  const r = run(doc.replace(/^\| vitest \| .*\n/m, ''));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /interlace: vitest/);
});

test('fails on a kind outside the four', () => {
  const r = run(doc.replace(/^(\| vitest \| \S+ \| )platform/m, '$1framework'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /vitest: framework/);
});
