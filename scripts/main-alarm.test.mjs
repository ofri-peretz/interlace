// node --test scripts/main-alarm.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plan, titleFor } from './main-alarm.mjs';

const run = {
  workflow: 'ci',
  event: 'push',
  runUrl: 'https://github.com/o/r/actions/runs/1',
  sha: '3a259ff0000000000000000000000000000000000',
};

test('a red push run with no open issue opens one named after the workflow', () => {
  const p = plan({ ...run, conclusion: 'failure', failedJobs: ['storybook (a11y)'] });
  assert.equal(p.action, 'create');
  assert.equal(p.title, 'Main is red: ci');
  assert.match(p.body, /`storybook \(a11y\)`/);
  assert.match(p.body, /3a259ff/);
  assert.match(p.body, /actions\/runs\/1/);
});

test('a red push run with an open issue comments on it, never a second issue', () => {
  const p = plan({ ...run, conclusion: 'timed_out', openIssue: 42 });
  assert.equal(p.action, 'comment');
  assert.equal(p.number, 42);
});

test('a green push run closes the open issue and says which commit', () => {
  const p = plan({ ...run, conclusion: 'success', openIssue: 42 });
  assert.equal(p.action, 'close');
  assert.equal(p.number, 42);
  assert.match(p.comment, /3a259ff/);
});

test('a green run with nothing open does nothing', () => {
  assert.equal(plan({ ...run, conclusion: 'success' }).action, 'none');
});

test('a cancelled run decides nothing: a newer merge cancelled it', () => {
  for (const conclusion of ['cancelled', 'skipped', 'neutral', 'stale'])
    assert.equal(plan({ ...run, conclusion, openIssue: 42 }).action, 'none', conclusion);
});

test('only push runs count: a PR or schedule run on main is not main going red', () => {
  for (const event of ['pull_request', 'schedule', 'merge_group', 'workflow_dispatch'])
    assert.equal(plan({ ...run, event, conclusion: 'failure' }).action, 'none', event);
});

test('each workflow has its own issue, so a green ci never closes a red lint', () => {
  assert.notEqual(titleFor('ci'), titleFor('lint'));
});
