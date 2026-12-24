// node --test scripts/release-sites.test.mjs
//
// Lock: merging does not deploy. Sites go out at 07:00 and 19:00 Eastern or by hand, and only
// the ones a changed file reaches. Too many is paid build time; too few is a stale site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITES, changedFile } from './release-sites.mjs';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const reached = (file, shared) =>
  Object.keys(SITES).filter((key) => changedFile(SITES[key], [file], shared));

test('a changed file reaches exactly the sites that ship it', () => {
  assert.deepEqual(reached('apps/landing/src/app/page.tsx'), ['landing']);
  assert.deepEqual(reached('packages/ui/src/button.tsx'), ['registry', 'storybook', 'npm']);
  assert.deepEqual(reached('benchmarks/typescript/results/a.json'), ['typescript-benchmarks']);
});

test('docs, tests, CI and visual baselines reach no site', () => {
  for (const file of [
    'docs/lessons.md',
    '.github/workflows/ci.yml',
    'packages/ui/__tests__/a.test.tsx',
    'packages/ui/src/button.test.tsx',
    'apps/storybook/visual/baselines/a.png',
  ]) {
    assert.deepEqual(reached(file), [], file);
  }
});

test('a lockfile bump waits for the Monday run, then reaches every site', () => {
  assert.deepEqual(reached('package-lock.json'), []);
  assert.deepEqual(reached('package-lock.json', true), Object.keys(SITES));
});

test('every folder a site reads exists', () => {
  for (const { reads } of Object.values(SITES))
    for (const folder of reads) assert.ok(existsSync(at(folder)), folder);
});

test('the workflow runs twice a day Eastern and by hand, never on push', () => {
  const text = readFileSync(at('.github/workflows/scheduled-release.yml'), 'utf8');
  assert.doesNotMatch(text, /^ {2}(?:push|pull_request|workflow_run):/mu);
  assert.match(text, /^ {2}workflow_dispatch:/mu);
  assert.deepEqual(
    [...text.matchAll(/cron: '([^']+)'\n\s+timezone: (\S+)/gu)].map((m) => `${m[1]} ${m[2]}`),
    ['0 7 * * 1', '0 7 * * 0,2-6', '0 19 * * *'].map((cron) => `${cron} America/New_York`),
  );
});

test('no site deploys on merge; only the release does', () => {
  for (const app of ['landing', 'npm', 'registry', 'storybook', 'typescript-benchmarks']) {
    const config = JSON.parse(
      readFileSync(new URL(`../apps/${app}/vercel.json`, import.meta.url), 'utf8'),
    );
    assert.equal(config.git?.deploymentEnabled, false, app);
  }
});
