// node --test scripts/scheduled-failure-report.test.mjs   (npm run main-alarm:test runs it in CI)
//
// Lock: a scheduled run that fails on main is heard. No pull request check runs on a schedule, so
// every workflow with a `schedule:` trigger is either listed in scheduled-failure-report.yml or
// reports every red run itself (REPORTS_ITSELF).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../.github/workflows/', import.meta.url));
const REPORTER = 'scheduled-failure-report.yml';

// Add one only if it opens an issue however the run goes red: a failed setup step included.
const REPORTS_ITSELF = [
  'mutation', // `mutation / nightly alarm` runs `always()`
];

// The workflow without its comments, so prose about a trigger is not read as one.
const code = (file) => {
  try {
    return readFileSync(join(DIR, file), 'utf8').replace(/^\s*#.*$/gmu, '');
  } catch {
    return '';
  }
};

const scheduled = readdirSync(DIR)
  .filter((f) => /\.ya?ml$/u.test(f) && /^ {2}schedule:/mu.test(code(f)))
  .map((f) => code(f).match(/^name:\s*(['"]?)(.+?)\1\s*$/mu)?.[2] ?? f);

const covered = [
  ...(code(REPORTER).match(/^ {4}workflows:\n((?: {6}- .*\n)+)/mu)?.[1] ?? '').matchAll(
    /- (['"]?)(.+?)\1\s*$/gmu,
  ),
].map((m) => m[2]);

test('every scheduled workflow reports a failed run', () => {
  assert.ok(scheduled.length > 0);
  const silent = scheduled.filter((n) => !covered.includes(n) && !REPORTS_ITSELF.includes(n));
  assert.deepEqual(silent, [], `fix: add these names to \`workflows:\` in ${REPORTER}`);
});

test('every listed name is a scheduled workflow (a rename would stop the reports)', () => {
  assert.deepEqual(
    [...covered, ...REPORTS_ITSELF].filter((n) => !scheduled.includes(n)),
    [],
  );
});

// Runs the reporting step with a fake `gh` that records each call.
function report(openIssue) {
  const script = code(REPORTER)
    .match(/^ {8}run: \|\n((?: {10}.*\n|\n)+)/mu)[1]
    .replace(/^ {10}/gmu, '');
  const dir = mkdtempSync(join(tmpdir(), 'sched-'));
  const log = join(dir, 'calls');
  writeFileSync(
    join(dir, 'gh'),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >> '${log}'
case "$1 $2" in
  "api "*) echo '- bench (xl-single): timed_out' ;;
  "issue list") echo '${openIssue}' ;;
esac
`,
  );
  chmodSync(join(dir, 'gh'), 0o755);
  const step = join(dir, 'step.sh');
  writeFileSync(step, script);
  execFileSync('bash', ['-eo', 'pipefail', step], {
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      GH_REPO: 'o/r',
      WORKFLOW: 'Control Bands',
      CONCLUSION: 'failure',
      SHA: 'abc123',
      RUN_ID: '1',
      ATTEMPT: '1',
      RUN_URL: 'https://example.test/runs/1',
    },
  });
  return readFileSync(log, 'utf8');
}

test('with no open issue, opens one with the failed jobs, commit and run', () => {
  const calls = report('');
  assert.match(
    calls,
    /^issue create --title Scheduled run failed: Control Bands --label ci-failure/mu,
  );
  for (const part of ['- bench (xl-single): timed_out', 'abc123', 'https://example.test/runs/1'])
    assert.ok(calls.includes(part), `body is missing ${part}`);
  assert.doesNotMatch(calls, /^issue comment/mu);
});

test('with an open issue, comments on it and opens no second one', () => {
  const calls = report('42');
  assert.match(calls, /^issue comment 42 /mu);
  assert.doesNotMatch(calls, /^issue create/mu);
});
