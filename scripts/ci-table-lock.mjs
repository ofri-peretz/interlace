#!/usr/bin/env node
// docs/AI_SDLC.md says: "When a gate is added, removed or changed, update the tables above in
// the same PR. A row that names a check that no longer exists is a bug." That was prose only,
// and it slipped: #463 (package contract) and #496 (Visual evidence) added pull-request checks
// the table never named. This lock holds the "What CI checks" table to the workflows:
//
//   1. every name in backticks in the table's first column is a check a pull request runs;
//   2. every check a pull request runs is named in the table, or in NOT_IN_TABLE with a reason;
//   3. every NOT_IN_TABLE entry still names a check (a stale exemption is a bug too).
//
//   node scripts/ci-table-lock.mjs          # exit 1 and list the drift
//   node --test scripts/ci-table-lock.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Checks a pull request runs that are not gates on its diff. Each says why.
export const NOT_IN_TABLE = {
  'storybook (build)': 'builds the Storybook the storybook checks read; catches nothing alone',
  'storybook (chromatic publish)': 'main pushes only: publishes Storybook, judges no PR',
  'mutation / nightly (shard ${{ matrix.shard }} of 12)': 'scheduled run; skipped on a PR',
  'mutation / nightly floors': 'scheduled run; skipped on a PR',
  'mutation / canaries': 'scheduled run; skipped on a PR',
  'mutation / nightly alarm': 'scheduled run; keeps an issue open while the nightly is red',
  band: 'ci-duration: measures other repos; on a PR it only tests itself',
  audit: 'ai-sdlc-audit: reads other repos; on a PR it only tests itself',
  review: 'Claude review: advisory comments, not a gate',
  scan: 'ringosec: advisory warnings (`fail-on: none`), not a gate',
  bench: 'typescript-benchmarks: weekly and manual runs only; skipped on a PR',
  publish: 'typescript-benchmarks: commits the weekly results; skipped on a PR',
  'stop ci of a closed pull request': 'runs as a PR closes, to cancel its ci run; judges nothing',
};

// A job's check name: its `name:` (or its key); `${{ … }}` parts match any text. A job that
// calls a reusable workflow (`uses:`) reports as `<name> / <inner job>`.
export function workflowChecks(text) {
  const pr = /^on:[^\n]*pull_request|^ {2}pull_request(_target)?:/m.test(text);
  const jobs = text.split(/^jobs:\s*$/m)[1] ?? '';
  const out = [];
  for (const line of jobs.split('\n')) {
    let m;
    if ((m = line.match(/^ {2}([\w-]+):\s*$/))) out.push({ name: m[1], reusable: false });
    else if (out.length && (m = line.match(/^ {4}name:(.*)$/)))
      out.at(-1).name = m[1].trim().replace(/^(['"])(.*)\1$/, '$2');
    else if (out.length && /^ {4}uses:\s/.test(line)) out.at(-1).reusable = true;
  }
  return { pr, checks: out.map((c) => ({ ...c, matches: matcher(c) })) };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function matcher({ name, reusable }) {
  const body = name
    .split(/\$\{\{.*?\}\}/)
    .map(escape)
    .join('.+');
  const re = new RegExp(`^${body}${reusable ? ' / .+' : ''}$`);
  return (s) => re.test(s);
}

// Backticked names in the first column of the table under "## What CI checks".
export function tableNames(md) {
  const section = md.split(/^## What CI checks\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  const names = [];
  for (const row of section
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)) {
    const first = row.split('|')[1] ?? '';
    for (const [, n] of first.matchAll(/`([^`]+)`/g)) names.push(n);
  }
  return names;
}

export function drift(names, checks, exempt = NOT_IN_TABLE) {
  const errors = [];
  for (const n of names)
    if (!checks.some((c) => c.matches(n)))
      errors.push(`table names \`${n}\`, which no pull-request job reports`);
  for (const c of checks)
    if (!(c.name in exempt) && !names.some((n) => c.matches(n)))
      errors.push(`pull-request check \`${c.name}\` is not in the table (or NOT_IN_TABLE)`);
  for (const e of Object.keys(exempt))
    if (!checks.some((c) => c.name === e)) errors.push(`NOT_IN_TABLE names \`${e}\`, no such job`);
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dir = join(root, '.github/workflows');
  const checks = readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => workflowChecks(readFileSync(join(dir, f), 'utf8')))
    .filter((w) => w.pr)
    .flatMap((w) => w.checks);
  const errors = drift(tableNames(readFileSync(join(root, 'docs/AI_SDLC.md'), 'utf8')), checks);
  if (errors.length) {
    console.error(`docs/AI_SDLC.md "What CI checks" is out of step with .github/workflows:`);
    for (const e of errors) console.error(`  - ${e}`);
    console.error('Name the check in the table (or in NOT_IN_TABLE with why) in the same PR.');
    process.exit(1);
  }
  console.log(`ci-table-lock: ${checks.length} pull-request checks, table in step`);
}
