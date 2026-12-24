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

// Nothing may narrow this: a workflow left out here is never heard. A job that hit its time limit
// can end `cancelled`.
test('the job runs for every red scheduled run, cancelled and timed out too', () => {
  const filter = code(REPORTER).match(/^ {4}if: >-\n((?: {6}.*\n)+)/mu)[1];
  assert.equal(
    filter.replace(/\s+/gu, ' ').trim(),
    "github.event.workflow_run.event == 'schedule' && " +
      `contains(fromJSON('["failure", "cancelled", "timed_out"]'), github.event.workflow_run.conclusion)`,
  );
});

// None of these opens an issue for every red run (a failed setup step opens none), so each stays
// listed, at the price of a second issue when its own one fires.
test('a workflow that reports only some of its failures stays listed', () => {
  for (const name of ['ai-sdlc-audit', 'ci-duration', 'review-pace', 'ui-nightly'])
    assert.ok(covered.includes(name), `${name} is not listed`);
});

// A concurrency group shared with a push or a manual run lets that run cancel the scheduled one,
// which then opens a false issue. `run_id` makes a group unique, so it is as safe.
test('another event cannot cancel a scheduled run', () => {
  const shared = readdirSync(DIR)
    // scheduled-release deploys production: split by event, two deploys could overlap and the
    // older commit land last. Its group is locked by the next test.
    .filter((f) => f !== 'scheduled-release.yml' && /^ {2}schedule:/mu.test(code(f)))
    .flatMap((f) =>
      [...code(f).matchAll(/^ *concurrency:(?:\s+group:)?[ \t]*(.+)$/gmu)]
        .filter(([, group]) => !/github\.(?:event_name|run_id)\b/u.test(group))
        .map(([, group]) => `${f}: ${group}`),
    );
  assert.deepEqual(shared, [], 'fix: add ${{ github.event_name }} to these concurrency groups');
});

test('production deploys keep one shared group that never cancels', () => {
  assert.match(
    code('scheduled-release.yml'),
    /^concurrency:\n {2}group: scheduled-release\n {2}cancel-in-progress: false$/mu,
  );
});

// A pipeline exits with its last command's status, so without pipefail `check --check | tee` passes
// on a breach. `shell: bash` turns pipefail on; GitHub's default shell does not.
test('no workflow step pipes a --check command without pipefail', () => {
  const piped = readdirSync(DIR)
    .filter((f) => /\.ya?ml$/u.test(f))
    .flatMap((f) =>
      code(f)
        .split(/^(?= {6}- )/mu)
        .slice(1)
        .map((chunk) => ({ f, step: chunk.split(/^(?= {0,5}\S)/mu)[0].replace(/\\\n/gu, ' ') })),
    )
    .flatMap(({ f, step }) => {
      const lines = step.replaceAll('||', '').split('\n');
      const at = lines.findIndex((line) => /--check\b[^|]*\|/u.test(line));
      const safe =
        /^ {6}(?:- | {2})shell: bash(?: +#.*)?$/mu.test(step) ||
        lines.slice(0, at + 1).some((line) => /\bset -[a-z]*o pipefail\b/u.test(line));
      return at < 0 || safe ? [] : [`${f}: ${lines[at].trim()}`];
    });
  assert.deepEqual(piped, [], 'fix: add `shell: bash` to these steps');
});

test('codeql still cancels a superseded pull request run', () => {
  assert.match(code('codeql.yml'), /group: .*github\.head_ref.*\n {2}cancel-in-progress: true/u);
});

// Runs the reporting step with a fake `gh` that records each call and applies `--jq` to `jobs`.
function report(
  openIssue,
  {
    workflow = 'Control Bands',
    conclusion = 'failure',
    jobs = [{ name: 'bench (xl-single)', conclusion: 'timed_out' }],
  } = {},
) {
  const script = code(REPORTER)
    .match(/^ {8}run: \|\n((?: {10}.*\n|\n)+)/mu)[1]
    .replace(/^ {10}/gmu, '');
  const dir = mkdtempSync(join(tmpdir(), 'sched-'));
  const log = join(dir, 'calls');
  writeFileSync(join(dir, 'jobs.json'), JSON.stringify({ jobs }));
  writeFileSync(
    join(dir, 'gh'),
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >> '${log}'
case "$1 $2" in
  "api "*) jq -r "\${@: -1}" '${join(dir, 'jobs.json')}' ;;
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
      WORKFLOW: workflow,
      CONCLUSION: conclusion,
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

// cq-vrt's `drift` job opens the `vrt-drift` issue for a failed build or shoot. Only a failure of
// that job itself, or a cancelled or timed-out run, is left for this reporter.
test('cq-vrt: a failure is reported here only when its drift job did not report it', () => {
  const name = code('cq-vrt.yml').match(/^ {2}drift:\n\s+name: (.+)$/mu)[1];
  const run = (drift, conclusion = 'failure') =>
    report('', {
      workflow: 'cq-vrt',
      conclusion,
      jobs: [
        { name: 'vrt (light 1/6)', conclusion: 'failure' },
        { name, conclusion: drift },
      ],
    });
  assert.doesNotMatch(run('success'), /^issue (?:create|comment)/mu);
  for (const drift of ['failure', 'cancelled', 'skipped'])
    assert.match(run(drift), /^issue create/mu, `drift ${drift}`);
  assert.match(run('success', 'cancelled'), /^issue create/mu);
});
