// Main alarm: one open issue per workflow while its last finished run on main is red.
//
// Twice main stayed red for days and nobody heard (docs/lessons.md, 2026-11-30 and 2026-12-13):
// pull requests run only the stories they change, so a check red on main's own code reads as
// normal on every PR, and red merges follow. A push run that ends red opens (or comments on)
// "Main is red: <workflow>"; the first green push run closes it. Cancelled runs say nothing:
// a newer merge cancels the older run, and the newer run decides.
//
//   RUN_ID=<id> GH_REPO=owner/repo GH_TOKEN=... node scripts/main-alarm.mjs
//   node --test scripts/main-alarm.test.mjs

const RED = new Set(['failure', 'timed_out', 'startup_failure']);

export const titleFor = (workflow) => `Main is red: ${workflow}`;

// What to do with the issue, from the finished run and the open issue (if any).
export function plan({ workflow, event, conclusion, failedJobs = [], runUrl, sha, openIssue }) {
  if (event !== 'push') return { action: 'none', reason: `event ${event} is not a push to main` };
  if (conclusion === 'success') {
    if (!openIssue) return { action: 'none', reason: 'green, no open issue' };
    return {
      action: 'close',
      number: openIssue,
      comment: `Green again on ${sha.slice(0, 7)}: ${runUrl}`,
    };
  }
  if (!RED.has(conclusion)) return { action: 'none', reason: `conclusion ${conclusion} decides nothing` };
  const jobs = failedJobs.length ? failedJobs.map((j) => `- \`${j}\``).join('\n') : '- (no job names)';
  const body =
    `\`${workflow}\` ended \`${conclusion}\` on main at ${sha.slice(0, 7)}: ${runUrl}\n\n` +
    `Failed jobs:\n${jobs}\n\n` +
    'While this is open, a red check on a pull request may be main\'s, not the PR\'s. Fix main ' +
    'first. Never re-run until green, skip a test or loosen a check to close this ' +
    '(docs/AI_SDLC.md, "Three rounds, then a person").';
  return openIssue
    ? { action: 'comment', number: openIssue, comment: body }
    : { action: 'create', title: titleFor(workflow), body };
}

async function main() {
  const { GH_TOKEN, GH_REPO, RUN_ID } = process.env;
  if (!GH_TOKEN || !GH_REPO || !RUN_ID) {
    console.error('main-alarm: needs GH_TOKEN, GH_REPO and RUN_ID');
    process.exit(2);
  }
  const api = async (path, init = {}) => {
    const res = await fetch(`https://api.github.com/repos/${GH_REPO}/${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${GH_TOKEN}`,
        accept: 'application/vnd.github+json',
        'content-type': 'application/json',
      },
    });
    if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${await res.text()}`);
    return res.json();
  };

  const run = await api(`actions/runs/${RUN_ID}`);
  const jobs = await api(`actions/runs/${RUN_ID}/jobs?per_page=100`);
  const failedJobs = jobs.jobs.filter((j) => RED.has(j.conclusion)).map((j) => j.name);
  const title = titleFor(run.name);
  const open = await api('issues?state=open&per_page=100');
  const openIssue = open.find((i) => !i.pull_request && i.title === title)?.number;

  const p = plan({
    workflow: run.name,
    event: run.event,
    conclusion: run.conclusion,
    failedJobs,
    runUrl: run.html_url,
    sha: run.head_sha,
    openIssue,
  });
  console.log(`main-alarm: ${p.action}${p.reason ? ` (${p.reason})` : ''}`);
  if (p.action === 'create')
    await api('issues', { method: 'POST', body: JSON.stringify({ title: p.title, body: p.body }) });
  if (p.action === 'comment' || p.action === 'close')
    await api(`issues/${p.number}/comments`, { method: 'POST', body: JSON.stringify({ body: p.comment }) });
  if (p.action === 'close')
    await api(`issues/${p.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
