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
const REPORTS_ITSELF = [];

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
// `check | tee log` passes when the check fails: Control Bands missed every breach that way.
test('no workflow step pipes a --check command, or any command into tee, without pipefail', () => {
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
      const at = lines.findIndex(
        (line) =>
          /--check\b[^|]*\|/u.test(line) ||
          (/\|\s*tee\b/u.test(line) && !/^\s*(?:- )?(?:run: )?(?:echo|printf) /u.test(line)),
      );
      const safe =
        /^ {6}(?:- | {2})shell: bash(?: +#.*)?$/mu.test(step) ||
        lines.slice(0, at + 1).some((line) => /\bset -[a-z]*o pipefail\b/u.test(line));
      return at < 0 || safe ? [] : [`${f}: ${lines[at].trim()}`];
    });
  assert.deepEqual(piped, [], 'fix: add `shell: bash`, or use ts-monorepo-ci/run-with-summary');
});

test('codeql still cancels a superseded pull request run', () => {
  assert.match(code('codeql.yml'), /group: .*github\.head_ref.*\n {2}cancel-in-progress: true/u);
});

// Opening, commenting and listing the failed jobs are tested in ofri-peretz/ts-monorepo-ci. Here:
// the shared action is told about the run that failed, not about this reporting run.
test('the shared action reports the run that failed, under a stable title', () => {
  const step = code(REPORTER)
    .split(/^(?= {6}- )/mu)
    .at(-1);
  assert.match(step, /uses: ofri-peretz\/ts-monorepo-ci\/report-failure@[0-9a-f]{40}\b/u);
  for (const line of [
    "title: 'Scheduled run failed: ${{ github.event.workflow_run.name }}'",
    'label: ci-failure',
    'run-id: ${{ github.event.workflow_run.id }}',
    'run-attempt: ${{ github.event.workflow_run.run_attempt }}',
  ])
    assert.ok(step.includes(`          ${line}\n`), `missing ${line}`);
  assert.match(step, /body: .*workflow_run\.conclusion.*workflow_run\.head_sha/u);
});

// cq-vrt's `drift` job opens the `vrt-drift` issue for a failed build or shoot. Only a failure of
// that job itself, or a cancelled or timed-out run, is left for this reporter.
test('cq-vrt: a failure is reported here only when its drift job did not report it', () => {
  const name = code('cq-vrt.yml').match(/^ {2}drift:\n\s+name: (.+)$/mu)[1];
  const [drift, issue] = code(REPORTER)
    .split(/^(?= {6}- )/mu)
    .slice(-2);
  assert.match(
    drift,
    /if: github\.event\.workflow_run\.name == 'cq-vrt' && github\.event\.workflow_run\.conclusion == 'failure'\n/u,
  );
  assert.match(issue, /if: steps\.drift\.outputs\.conclusion != 'success'\n/u);

  const dir = mkdtempSync(join(tmpdir(), 'sched-'));
  const step = join(dir, 'step.sh');
  writeFileSync(step, drift.match(/^ {8}run: \|\n((?: {10}.*\n)+)/mu)[1].replace(/^ {10}/gmu, ''));
  const run = (gh) => {
    writeFileSync(join(dir, 'gh'), `#!/usr/bin/env bash\n${gh}\n`);
    chmodSync(join(dir, 'gh'), 0o755);
    const GITHUB_OUTPUT = join(dir, 'out');
    writeFileSync(GITHUB_OUTPUT, '');
    execFileSync('bash', ['-e', step], {
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        GH_REPO: 'o/r',
        RUN_ID: '1',
        ATTEMPT: '1',
        GITHUB_OUTPUT,
      },
    });
    return readFileSync(GITHUB_OUTPUT, 'utf8').trim();
  };
  const jobs = (conclusion) => {
    const list = [
      { name: 'vrt (light 1/6)', conclusion: 'failure' },
      { name, conclusion },
    ];
    writeFileSync(join(dir, 'jobs.json'), JSON.stringify({ jobs: list }));
    return `jq -r "\${@: -1}" '${join(dir, 'jobs.json')}'`;
  };
  for (const conclusion of ['success', 'failure', 'skipped'])
    assert.equal(run(jobs(conclusion)), `conclusion=${conclusion}`);
  assert.equal(run('exit 1'), 'conclusion=', 'an API error must not hide the failure');
});

// CodeQL reuses main's stored database only while no `queries:` are set, so a PR or main run must pass none.
test('codeql runs its wider query set at night only, and a new alert fails that run', () => {
  const file = code('codeql.yml');
  assert.deepEqual(
    file.match(/^ +queries: .*$/gmu)?.map((line) => line.trim()),
    ["queries: ${{ github.event_name == 'schedule' && 'security-and-quality' || '' }}"],
  );
  assert.match(file, /cron: '0 4 \* \* \*'/u);
  assert.match(file, /if: github\.event_name == 'schedule'\n[\s\S]*test ! -s new-alerts\.txt/u);
});
