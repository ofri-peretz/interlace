#!/usr/bin/env node
// Required checks (docs/intents/pace-levers, step 4): a check that passed on every one of the last
// 100 runs into main but that branch protection does not require can still be red at merge time.
// "A run into main" is the head commit of the PR a main commit came from: those are the checks that
// gate a merge. Checks that run only on push to main (release, deploy) never show up on a PR, so they
// are never proposed; making one required would block every PR.
//
//   node scripts/ai-sdlc/required-checks.mjs           # list stable checks that are not required
//   node scripts/ai-sdlc/required-checks.mjs --check   # exit 1 if any exist
//   node scripts/ai-sdlc/required-checks.mjs --apply   # mark them required on main (needs admin)
import { execFileSync } from "node:child_process";
import { REPOS, slug } from "./audit.mjs";

const RUNS = 100;
const MIN_RUNS = 20; // fewer merges than this is too thin a sample to make anything required
// Checks run by an outside service: an outage or spent quota there would block every merge.
export const NEVER = /^Vercel|^review$/;
const OWN = REPOS.filter((r) => !r.includes("/")); // lanaihq/lanai is work, not ours to change

function gh(args, input) {
  try {
    const out = execFileSync("gh", args, { encoding: "utf8", input, maxBuffer: 1 << 26, stdio: ["pipe", "pipe", "pipe"] });
    return { ok: true, json: out.trim() ? JSON.parse(out) : null };
  } catch (e) {
    return { ok: false, notFound: /HTTP 404|Not Found/.test(String(e.stderr)), err: String(e.stderr).trim().split("\n")[0] };
  }
}

// A check counts when it reports SUCCESS on every run; a check missing from one run (path-filtered,
// added later) or with any other conclusion is not stable.
export function stableUnrequired(runs, required) {
  if (!runs.length) return [];
  const green = runs.map(
    (r) =>
      new Set(
        (r?.contexts?.nodes ?? [])
          .map((c) => (c.name ? [c.name, c.conclusion] : [c.context, c.state]))
          .filter(([, s]) => s === "SUCCESS")
          .map(([n]) => n),
      ),
  );
  return [...green[0]].filter((n) => !NEVER.test(n) && !required.has(n) && green.every((g) => g.has(n))).sort();
}

// 25 commits per call: 100 commits x 100 contexts in one call times out (504) on eslint, interlace, burgee.
function runs(repo) {
  const [owner, name] = slug(repo).split("/");
  const out = [];
  let after = null;
  while (out.length < RUNS) {
    const q = `{repository(owner:"${owner}",name:"${name}"){ref(qualifiedName:"refs/heads/main"){target{...on Commit{
      history(first:25${after ? `,after:${JSON.stringify(after)}` : ""}){pageInfo{hasNextPage endCursor}nodes{associatedPullRequests(first:1){nodes{
        commits(last:1){nodes{commit{statusCheckRollup{contexts(first:100){nodes{
          ...on CheckRun{name conclusion} ...on StatusContext{context state}}}}}}}}}}}}}}}}`;
    let r = gh(["api", "graphql", "-f", `query=${q}`]);
    if (!r.ok) r = gh(["api", "graphql", "-f", `query=${q}`]); // one retry: GitHub 502/504s now and then
    if (!r.ok) throw new Error(`${repo}: ${r.err}`);
    const h = r.json.data.repository.ref?.target.history;
    if (!h) break;
    out.push(...h.nodes);
    if (!h.pageInfo.hasNextPage) break;
    after = h.pageInfo.endCursor;
  }
  return out
    .slice(0, RUNS)
    .map((c) => c.associatedPullRequests.nodes[0]?.commits.nodes[0]?.commit.statusCheckRollup)
    .filter(Boolean);
}

// Required = classic branch protection plus any ruleset on main.
function required(repo) {
  const out = new Set();
  const p = gh(["api", `repos/${slug(repo)}/branches/main/protection/required_status_checks`]);
  if (p.ok) for (const c of p.json.contexts) out.add(c);
  else if (/Upgrade to GitHub Pro/.test(p.err)) return null; // private repo on the free plan: nothing can be required
  else if (!p.notFound) throw new Error(`${repo}: ${p.err}`);
  const rules = gh(["api", `repos/${slug(repo)}/rules/branches/main`]);
  if (rules.ok)
    for (const r of rules.json)
      if (r.type === "required_status_checks") for (const c of r.parameters.required_status_checks) out.add(c.context);
  return { set: out, hasProtection: p.ok };
}

function apply(repo, names, hasProtection) {
  const s = slug(repo);
  // No classic protection (404, rulesets only or none): PUT creates it with only these checks set.
  const r = hasProtection
    ? gh(["api", "-X", "POST", `repos/${s}/branches/main/protection/required_status_checks/contexts`, "--input", "-"], JSON.stringify(names))
    : gh(["api", "-X", "PUT", `repos/${s}/branches/main/protection`, "--input", "-"],
        JSON.stringify({ required_status_checks: { strict: false, contexts: names }, enforce_admins: false, required_pull_request_reviews: null, restrictions: null }));
  if (!r.ok) throw new Error(`${repo}: ${r.err}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2);
  const gaps = [];
  let failed = false;
  for (const repo of OWN) {
    try {
      const rs = runs(repo);
      if (rs.length < MIN_RUNS) {
        console.log(`${repo}: ${rs.length} PR runs into main, under ${MIN_RUNS}; skipped`);
        continue;
      }
      const req = required(repo);
      if (!req) {
        console.log(`${repo}: private on the free plan, branch protection unavailable; skipped`);
        continue;
      }
      const missing = stableUnrequired(rs, req.set);
      console.log(`${repo}: ${rs.length} runs, ${req.set.size} required, ${missing.length} stable but not required${missing.length ? `: ${missing.join(", ")}` : ""}`);
      if (!missing.length) continue;
      if (argv.includes("--apply")) {
        apply(repo, missing, req.hasProtection);
        console.log(`${repo}: now required: ${missing.join(", ")}`);
      } else gaps.push(repo);
    } catch (e) {
      console.error(String(e.message));
      failed = true;
    }
  }
  if (gaps.length) console.error(`stable checks not required in: ${gaps.join(", ")} (fix: --apply)`);
  if (failed || (argv.includes("--check") && gaps.length)) process.exit(1);
}
