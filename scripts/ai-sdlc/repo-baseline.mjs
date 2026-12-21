#!/usr/bin/env node
// Repo baseline: the GitHub settings every repo we own needs so an agent's PR can merge on its own.
// Reads every non-fork, non-archived repo under OWNERS (not a hand-kept list, so a new repo is covered).
//
//   node scripts/ai-sdlc/repo-baseline.mjs           # list drift, exit 1 if any
//   node scripts/ai-sdlc/repo-baseline.mjs --apply   # fix drift through `gh api`, then re-check
//
// ponytail: settings and one label only. The Actions policy (pull_request_target) is a security
// setting, so it stays a human call and is not applied here.
import { execFileSync } from 'node:child_process';

export const OWNERS = [
  ['user', 'ofri-peretz'],
  ['organization', 'ringosec'],
];
export const LABEL = 'needs-ofri';

// What a repo is missing, as fix keys. Pure, so the test needs no network.
// ponytail: GitHub's free plan ignores allow_auto_merge on private repos, so it is only required
// on public ones. A paid plan (Ofri's call, in QUEUE.md) would let it apply everywhere.
export const drift = (r) => [
  ...(r.autoMergeAllowed || r.isPrivate ? [] : ['allow_auto_merge']),
  ...(r.deleteBranchOnMerge ? [] : ['delete_branch_on_merge']),
  ...(r.label ? [] : ['label']),
];

const gh = (args) =>
  execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

export function list() {
  const fields = `nodes{nameWithOwner isArchived isPrivate autoMergeAllowed deleteBranchOnMerge label(name:"${LABEL}"){name}}`;
  const q = `{${OWNERS.map(([kind, login], i) => `o${i}:${kind}(login:"${login}"){repositories(first:100,isFork:false${kind === 'user' ? ',ownerAffiliations:OWNER' : ''}){${fields}}}`).join(' ')}}`;
  const data = JSON.parse(gh(['api', 'graphql', '-f', `query=${q}`])).data;
  return Object.values(data)
    .flatMap((o) => o.repositories.nodes)
    .filter((r) => !r.isArchived);
}

function apply(repo, keys) {
  const errors = [];
  const flags = keys.filter((k) => k !== 'label').flatMap((k) => ['-F', `${k}=true`]);
  try {
    if (flags.length) gh(['api', '-X', 'PATCH', `repos/${repo}`, ...flags]);
    if (keys.includes('label'))
      gh([
        'label',
        'create',
        LABEL,
        '-R',
        repo,
        '--color',
        'B60205',
        '--description',
        "Waits on Ofri's call; agents skip it",
      ]);
  } catch (e) {
    errors.push(String(e.stderr || e.message).split('\n')[0]);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const doApply = process.argv.includes('--apply');
  let bad = list()
    .map((r) => [r.nameWithOwner, drift(r)])
    .filter(([, d]) => d.length);
  if (doApply) {
    for (const [repo, d] of bad) for (const e of apply(repo, d)) console.error(`${repo}: ${e}`);
    bad = list()
      .map((r) => [r.nameWithOwner, drift(r)])
      .filter(([, d]) => d.length);
  }
  for (const [repo, d] of bad) console.log(`${repo}: missing ${d.join(', ')}`);
  console.log(bad.length ? `${bad.length} repo(s) off the baseline` : 'every repo on the baseline');
  process.exit(bad.length ? 1 : 0);
}
