// node --test scripts/ci-table-lock.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drift, tableNames, workflowChecks } from './ci-table-lock.mjs';

const wf = `name: x
on:
  pull_request:
jobs:
  build:
    name: build (turbo)
    runs-on: ubuntu-latest
  shards:
    name: 'storybook (\${{ matrix.check }} \${{ matrix.shard }})'
  hookset:
    uses: org/repo/.github/workflows/hookset.yml@v1
`;

const md = (rows) => `# t

## What CI checks

| Job | Catches |
| --- | ------- |
${rows.map((r) => `| ${r} | something |`).join('\n')}

## Next
| \`ignored\` | not this table |
`;

test('reads job names, matrix patterns and reusable calls', () => {
  const { pr, checks } = workflowChecks(wf);
  assert.equal(pr, true);
  assert.deepEqual(checks.map((c) => c.name), ['build (turbo)', 'storybook (${{ matrix.check }} ${{ matrix.shard }})', 'hookset']);
  assert.ok(checks[1].matches('storybook (visual 1/3)'));
  assert.ok(checks[2].matches('hookset / hookset check'));
  assert.ok(!checks[2].matches('hookset'));
});

test('a workflow with no pull_request trigger is not a PR check', () => {
  assert.equal(workflowChecks('on:\n  schedule:\njobs:\n  a:\n').pr, false);
  assert.equal(workflowChecks('on: [push, pull_request]\njobs:\n  a:\n').pr, true);
});

test('only the first column of the CI table counts', () => {
  assert.deepEqual(tableNames(md(['`a`, `b (c, d)`', 'plain'])), ['a', 'b (c, d)']);
});

test('a table in step passes', () => {
  const { checks } = workflowChecks(wf);
  const names = tableNames(md(['`build (turbo)`', '`storybook (visual 1/3)`', '`hookset / hookset check`']));
  assert.deepEqual(drift(names, checks, {}), []);
});

test('a new PR check the table does not name fails', () => {
  const { checks } = workflowChecks(wf);
  const errors = drift(tableNames(md(['`build (turbo)`', '`hookset / x`'])), checks, {});
  assert.equal(errors.length, 1);
  assert.match(errors[0], /storybook/);
});

test('a row naming a removed check fails', () => {
  const { checks } = workflowChecks(wf);
  const errors = drift(['build (turbo)', 'storybook (a b)', 'hookset / x', 'eslint (affected)'], checks, {});
  assert.deepEqual(errors, ['table names `eslint (affected)`, which no pull-request job reports']);
});

test('an exemption is honoured, and a stale one fails', () => {
  const { checks } = workflowChecks(wf);
  assert.deepEqual(drift(['storybook (a b)', 'hookset / x'], checks, { 'build (turbo)': 'why' }), []);
  assert.match(drift(['build (turbo)', 'storybook (a b)', 'hookset / x'], checks, { gone: 'why' })[0], /NOT_IN_TABLE names `gone`/);
});
