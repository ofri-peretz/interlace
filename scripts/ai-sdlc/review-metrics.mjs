#!/usr/bin/env node
// Review control band (docs/ai-sdlc/REVIEW-VS-ANTHROPIC.md): our merged PRs graded against the
// numbers Anthropic published for its own code review, read through `gh api graphql` on a page budget.
//
//   node scripts/ai-sdlc/review-metrics.mjs                     # one line per repo + TOTAL
//   node scripts/ai-sdlc/review-metrics.mjs --json
//   node scripts/ai-sdlc/review-metrics.mjs --check             # exit 1 if TOTAL is behind the band
//   node scripts/ai-sdlc/review-metrics.mjs --since 2026-06-01 --max-pages 80
//   node scripts/ai-sdlc/review-metrics.mjs --cache raw.json    # reuse raw PRs; reruns spend no API
//   node scripts/ai-sdlc/review-metrics.mjs --fixture raw.json  # read raw PRs from a file, never gh
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { REPOS, slug } from "./audit.mjs";

const BAND = new URL("../../.sdlc/bands/review.json", import.meta.url);
export const band = () => JSON.parse(readFileSync(BAND, "utf8"));

// Agents that review code. Deploy, CI and dependency bots comment too, but do not review.
const REVIEWERS =
  /^(claude|coderabbitai|github-advanced-security|copilot-pull-request-reviewer|gemini-code-assist)(\[bot\])?$/i;
const isReviewer = (a) => !!a && REVIEWERS.test(a.login);
const isBot = (a) => !a || a.__typename === "Bot" || /\[bot\]$/i.test(a.login);
const H = 36e5,
  DAY = 864e5;
const nearest = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r1 = (x) =>
  x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10;
const per = (n, d, k) => (d ? r1((k * n) / d) : null); // n/a, never 0, when there is nothing to divide

// Days for merged PRs per 30-day bucket to double: ln2 / slope of a log-linear least-squares fit.
export function doublingDays(counts) {
  const pts = counts
    .map((c, i) => [i * 30, Math.log(c)])
    .filter(([, y]) => Number.isFinite(y));
  if (pts.length < 3) return null;
  const n = pts.length,
    mx = pts.reduce((s, p) => s + p[0], 0) / n,
    my = pts.reduce((s, p) => s + p[1], 0) / n;
  const slope =
    pts.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) /
    pts.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  return slope > 0 ? Math.round(Math.LN2 / slope) : null;
}

// Escaped defect: a merged fix or revert that blames an earlier merged PR of the same repo, merged
// within 14 days before it. Blame = the reference is in the title, or next to regress/broke/
// introduced/caused/revert in the body with no other #ref between. A sweep that only lists PRs blames none; a release is never blamed.
// ponytail: text heuristic, ~6 in 10 spot-checked hits real (2026-12-13), so an upper bound; an incident log replaces it (docs/intents/review-outcomes).
function escapedSet(merged) {
  const byKey = new Map(merged.map((p) => [`${p.repo}#${p.number}`, p]));
  const out = new Set();
  for (const p of merged.filter((p) => /^(revert|fix)/i.test(p.title))) {
    const text = `${p.title}\n${p.body ?? ""}`;
    for (const m of text.matchAll(/(?<![\w/])#(\d+)\b/g)) {
      const o = byKey.get(`${p.repo}#${m[1]}`);
      if (!o || o === p || /^chore\(release\)/.test(o.title)) continue;
      const near = new RegExp(
        `(regress|broke|introduc|caused|revert)[^\\n#]{0,60}#${m[1]}\\b|#${m[1]}\\b[^\\n#]{0,60}(regress|broke|introduc|caused)`,
        "i",
      );
      const gap = Date.parse(p.mergedAt) - Date.parse(o.mergedAt);
      if (
        (p.title.includes(m[0]) || near.test(text)) &&
        gap > 0 &&
        gap < 14 * DAY
      )
        out.add(o);
    }
  }
  return out;
}

export function summarise(prs, { since, now = Date.now() }) {
  const merged = prs.filter((p) => p.mergedAt);
  const buckets = Array(
    Math.max(1, Math.floor((now - Date.parse(since)) / (30 * DAY))),
  ).fill(0);
  for (const p of merged) {
    const i =
      buckets.length -
      1 -
      Math.floor((now - Date.parse(p.mergedAt)) / (30 * DAY));
    if (i >= 0) buckets[i]++;
  }
  const ttm = merged.map(
    (p) => (Date.parse(p.mergedAt) - Date.parse(p.createdAt)) / H,
  );
  let agent = 0,
    human = 0;
  const firstMin = [],
    rounds = [];
  for (const p of merged) {
    const ev = [
      ...p.reviews.nodes.map((x) => ({ a: x.author, t: x.submittedAt })),
      ...p.comments.nodes.map((x) => ({ a: x.author, t: x.createdAt })),
    ];
    const reviews = p.reviews.nodes.filter(
      (x) => isReviewer(x.author) && x.submittedAt,
    );
    if (ev.some((x) => isReviewer(x.a))) {
      agent++;
      rounds.push(reviews.length || 1);
      if (reviews.length)
        firstMin.push(
          (Math.min(...reviews.map((x) => Date.parse(x.submittedAt))) -
            Date.parse(p.createdAt)) /
            6e4,
        );
    }
    if (ev.some((x) => !isBot(x.a) && x.a.login !== p.author?.login)) human++;
  }
  const n = merged.length;
  return {
    merged: n,
    per30d: buckets,
    doublingDays: doublingDays(buckets),
    ttmMedianH: r1(nearest(ttm, 0.5)),
    ttmP90H: r1(nearest(ttm, 0.9)),
    agentReviewedPct: per(agent, n, 100),
    humanReviewedPct: per(human, n, 100),
    agentFirstReviewMedianMin: r1(nearest(firstMin, 0.5)),
    reviewRoundsMean: rounds.length
      ? r1(rounds.reduce((s, x) => s + x, 0) / rounds.length)
      : null,
    reviewRoundsP95: nearest(rounds, 0.95),
    escapedPer1000: per(escapedSet(merged).size, n, 1000),
    revertsPer1000: per(
      merged.filter((p) => /^revert/i.test(p.title)).length,
      n,
      1000,
    ),
  };
}

// Band keys are summary keys with a Max (upper limit) or Min (lower limit) suffix. n/a is not a gap.
export function gaps(s, b) {
  const out = [];
  for (const [k, lim] of Object.entries(b)) {
    const m = k.match(/^(.+)(Max|Min)$/);
    if (!m || s[m[1]] == null) continue;
    if (m[2] === "Max" ? s[m[1]] > lim : s[m[1]] < lim)
      out.push(`${m[1]} ${s[m[1]]} ${m[2] === "Max" ? ">" : "<"} ${lim}`);
  }
  return out;
}

const Q = `query($o:String!,$r:String!,$c:String){repository(owner:$o,name:$r){pullRequests(states:MERGED,first:100,after:$c,orderBy:{field:CREATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor}nodes{number title body createdAt mergedAt author{login}
 reviews(first:30){nodes{author{login __typename} submittedAt}} comments(first:40){nodes{author{login __typename} createdAt}}}}}}`;

function fetchRepo(repo, since, budget) {
  const [o, r] = slug(repo).split("/");
  const out = [];
  for (let c = null; ; ) {
    if (budget.left-- <= 0)
      throw new Error("API page budget spent; raise --max-pages");
    const a = [
      "api",
      "graphql",
      "-f",
      `query=${Q}`,
      "-F",
      `o=${o}`,
      "-F",
      `r=${r}`,
      ...(c ? ["-F", `c=${c}`] : []),
    ];
    const prs = JSON.parse(
      execFileSync("gh", a, { encoding: "utf8", maxBuffer: 1 << 28 }),
    ).data?.repository?.pullRequests;
    if (!prs) return out;
    for (const p of prs.nodes)
      if (p.createdAt >= since) out.push({ ...p, repo });
    if (!prs.pageInfo.hasNextPage || prs.nodes.at(-1).createdAt < since)
      return out;
    c = prs.pageInfo.endCursor;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2);
  const opt = (k, d) => {
    const i = argv.indexOf(k);
    return i < 0 ? d : argv[i + 1];
  };
  const since = opt("--since", "2026-06-01");
  const file = opt("--fixture", opt("--cache", null));
  const budget = { left: Number(opt("--max-pages", "80")) };
  // Our own repos, plus whylikedis (commits to main, so it reports 0 PRs); work repos are not ours to grade.
  const repos = [...REPOS.filter((r) => !r.includes("/")), "whylikedis"];
  const raw =
    file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const all = [],
    perRepo = {};
  for (const r of repos) {
    if (!raw[r] && argv.includes("--fixture")) continue;
    raw[r] ??= fetchRepo(r, since, budget);
    all.push(...raw[r]);
    perRepo[r] = summarise(raw[r], { since });
  }
  if (file && !argv.includes("--fixture"))
    writeFileSync(file, JSON.stringify(raw));
  const total = summarise(all, { since });
  const behind = gaps(total, band());
  if (argv.includes("--json"))
    console.log(JSON.stringify({ since, total, perRepo, behind }, null, 2));
  else
    for (const [k, v] of Object.entries({ ...perRepo, TOTAL: total }))
      console.log(k.padEnd(17), JSON.stringify(v));
  if (behind.length)
    console.error(`behind Anthropic's published numbers: ${behind.join("; ")}`);
  if (argv.includes("--check") && behind.length) process.exit(1);
}
