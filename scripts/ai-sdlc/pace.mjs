#!/usr/bin/env node
// PR pace by segment (docs/intents/review-outcomes): merged PRs per 30-day window, how fast that
// doubles, and whether review keeps up (open backlog, median time to merge). Three segments, each
// graded only against its own past; never summed. Counting rules beside Anthropic's: docs/ai-sdlc/REVIEW-VS-ANTHROPIC.md.
//
//   node scripts/ai-sdlc/pace.mjs                  # one table per segment
//   node scripts/ai-sdlc/pace.mjs --json
//   node scripts/ai-sdlc/pace.mjs --check          # exit 1 if a segment's trend doubles slower than the band
//   node scripts/ai-sdlc/pace.mjs --red            # also rank failing check names of this cycle's red merges
//   node scripts/ai-sdlc/pace.mjs --missed         # on a cycle's first day, the segments that missed (JSON)
//   node scripts/ai-sdlc/pace.mjs --fixture f.json # read search results from a file, never gh
// Cycles and levers: docs/intents/pace-cadence/spec.md.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { doublingDays } from "./review-metrics.mjs";

const BAND = new URL("../../.sdlc/bands/pace.json", import.meta.url);
const DAY = 864e5;
const BOTS =
  "-author:app/dependabot -author:app/github-actions -author:app/renovate";
// Work repos (SnappyGifts, lanaihq) are employment, not OSS; whylikedis is ours.
// is:public: the Actions token sees only public repos, so a local run would count more than CI.
export const SEGMENTS = {
  own: `is:public user:ofri-peretz user:whylikedis ${BOTS}`,
  upstream: `is:public author:ofri-peretz -user:ofri-peretz -user:whylikedis -user:ringosec -user:SnappyGifts -user:lanaihq`,
  ringosec: `is:public user:ringosec ${BOTS}`,
};

export function windows(now, n = 7) {
  const end = Date.parse(new Date(now).toISOString().slice(0, 10));
  return Array.from({ length: n }, (_, i) => {
    const e = end - (n - 1 - i) * 30 * DAY;
    return [
      new Date(e - 30 * DAY).toISOString().slice(0, 10),
      new Date(e).toISOString().slice(0, 10),
    ];
  });
}

// Cycles run 30 days from the band's anchor; windows step back from the current cycle's start.
export const cycleStartOf = (now, anchor) => {
  const a = Date.parse(anchor);
  return a + Math.floor((now - a) / (30 * DAY)) * 30 * DAY;
};

// Target doubles the last full cycle; pace is the linear run-rate to it.
export const cycleOf = (lastMerged, toDate, daysGone) => {
  const target = 2 * lastMerged;
  return { target, toDate, pace: Math.ceil((target * daysGone) / 30), daysGone };
};

const gql = (q) => {
  // One retry: GitHub search 502s now and then.
  for (let t = 0; ; t++)
    try {
      return JSON.parse(
        execFileSync("gh", ["api", "graphql", "-f", `query={${q}}`], {
          encoding: "utf8",
          maxBuffer: 1 << 26,
          stdio: ["ignore", "pipe", "pipe"],
        }),
      ).data;
    } catch (e) {
      if (t) throw e;
    }
};

// One GraphQL call per segment: issueCount needs no paging, so a 1,924-PR window costs one alias.
// ponytail: median time to merge is from the newest 100 merged per window, a sample when a window has more.
function query(seg, wins, start) {
  const q = SEGMENTS[seg];
  const a = wins.map(([s, e], i) => {
    const m = `is:pr is:merged merged:${s}..${e} ${q}`;
    return `w${i}m:search(type:ISSUE,first:0,query:${JSON.stringify(m)}){issueCount}
w${i}g:search(type:ISSUE,first:0,query:${JSON.stringify(`${m} status:success`)}){issueCount}
w${i}o:search(type:ISSUE,first:0,query:${JSON.stringify(`is:pr created:${s}..${e} ${q}`)}){issueCount}
w${i}x:search(type:ISSUE,first:0,query:${JSON.stringify(`is:pr is:unmerged is:closed created:${s}..${e} ${q}`)}){issueCount}
w${i}r:search(type:ISSUE,first:0,query:${JSON.stringify(`${m} revert in:title`)}){issueCount}
w${i}b1:search(type:ISSUE,first:0,query:${JSON.stringify(`is:pr is:open created:<${e} ${q}`)}){issueCount}
w${i}b2:search(type:ISSUE,first:0,query:${JSON.stringify(`is:pr created:<${e} closed:>=${e} ${q}`)}){issueCount}
w${i}t:search(type:ISSUE,first:100,query:${JSON.stringify(`${m} sort:created-desc`)}){nodes{...on PullRequest{createdAt mergedAt}}}`;
  });
  a.push(`c:search(type:ISSUE,first:0,query:${JSON.stringify(`is:pr is:merged merged:>=${start} ${q}`)}){issueCount}`);
  // One call per window: all 56 searches in one call time out at GitHub (502).
  return Object.assign({}, ...a.map(gql));
}

// Red merges this cycle (merged past a failing check), their failing check names.
// ponytail: newest 100 per segment; page when a cycle has more red merges than that.
function redQuery(seg, start) {
  const m = `is:pr is:merged merged:>=${start} status:failure ${SEGMENTS[seg]} sort:created-desc`;
  return gql(`r:search(type:ISSUE,first:100,query:${JSON.stringify(m)}){nodes{...on PullRequest{commits(last:1){nodes{commit{statusCheckRollup{contexts(first:100){nodes{...on CheckRun{name conclusion} ...on StatusContext{context state}}}}}}}}}}`).r.nodes;
}

const BAD = new Set(["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE"]);
export function redCauses(prs) {
  const n = {};
  for (const p of prs)
    for (const c of p.commits?.nodes?.[0]?.commit?.statusCheckRollup?.contexts?.nodes ?? [])
      if (BAD.has(c.conclusion ?? c.state)) n[c.name ?? c.context] = (n[c.name ?? c.context] ?? 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// On a cycle's first day: segments whose last full cycle fell short of doubling the one before.
export const missed = (segs) =>
  Object.entries(segs)
    .filter(([, s]) => s.cycle && s.cycle.daysGone < 1)
    .filter(([, s]) => {
      const [p, l] = s.rows.slice(-2);
      return p.merged > 0 && l.merged < 2 * p.merged;
    })
    .map(([seg, s]) => ({ seg, row: s.rows.at(-1), target: 2 * s.rows.at(-2).merged }));

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const r1 = (x) =>
  x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10;

// Raw search data -> one row per window, plus the segment's doubling times.
// `merged` counts every merged PR by a person, as Anthropic's "merged changes" does. `greenPct` is the share whose
// head passed its own checks (status:success): a padded count shows up there as a falling share, not a gamed number.
// ponytail: status:success also misses PRs merged past a failing non-required check, so it is a floor.
export function segment(d, wins) {
  const rows = wins.map(([s, e], i) => {
    const merged = d[`w${i}m`].issueCount;
    const ttm = d[`w${i}t`].nodes
      .filter((p) => p.mergedAt)
      .map((p) => (Date.parse(p.mergedAt) - Date.parse(p.createdAt)) / 36e5);
    const opened = d[`w${i}o`].issueCount;
    return {
      window: `${s}..${e}`,
      merged,
      greenPct: merged ? r1((100 * d[`w${i}g`].issueCount) / merged) : null,
      opened,
      closedUnmerged: d[`w${i}x`].issueCount,
      mergedPerOpenedPct: opened ? r1((100 * merged) / opened) : null,
      revertsPer1000: merged
        ? r1((1000 * d[`w${i}r`].issueCount) / merged)
        : null,
      backlogAtEnd: d[`w${i}b1`].issueCount + d[`w${i}b2`].issueCount,
      ttmMedianH: r1(median(ttm)),
    };
  });
  const c = rows.map((r) => r.merged);
  const [p, l] = c.slice(-2);
  return {
    rows,
    lastWindowDoublingDays:
      p > 0 && l > p ? Math.round((30 * Math.LN2) / Math.log(l / p)) : null,
    trendDoublingDays: doublingDays(c.slice(-4)), // 120 days: one month swings too much to gate on
  };
}

// A segment with no merged PRs yet has no baseline: reported, never failed. Green and merge-share floors
// read the last window only (pace-levers spec steps 1 and 2).
export function behind(segs, band) {
  return Object.entries(segs)
    .filter(([, s]) => s.rows.some((r) => r.merged))
    .flatMap(([k, s]) => {
      const [prev, last] = s.rows.slice(-2);
      const share = band.mergedPerOpenedPctMin?.[k];
      return [
        s.cycle &&
          s.cycle.toDate < s.cycle.pace &&
          `${k}: ${s.cycle.toDate} < pace ${s.cycle.pace}`,
        k === "upstream" &&
          band.upstreamBacklogGrowthMax != null &&
          prev &&
          last.backlogAtEnd - prev.backlogAtEnd > band.upstreamBacklogGrowthMax &&
          `${k}: backlog ${last.backlogAtEnd} > ${prev.backlogAtEnd}`,
        (s.trendDoublingDays == null ||
          s.trendDoublingDays > band.doublingDaysMax) &&
          `${k}: doubles every ${s.trendDoublingDays ?? "never (not growing)"} days > ${band.doublingDaysMax}`,
        last.greenPct != null &&
          last.greenPct < band.greenPctMin &&
          `${k}: green ${last.greenPct}% < ${band.greenPctMin}`,
        band.revertsPer1000Max != null &&
          last.revertsPer1000 != null &&
          last.revertsPer1000 > band.revertsPer1000Max &&
          `${k}: reverts ${last.revertsPer1000}/1000 > ${band.revertsPer1000Max}`,
        share != null &&
          last.mergedPerOpenedPct != null &&
          last.mergedPerOpenedPct < share &&
          `${k}: merges ${last.mergedPerOpenedPct}% of opened < ${share}`,
      ].filter(Boolean);
    });
}

// Ready queue per segment (pace-cadence step 5): specs accepted in the last window, the work agents can
// start without waiting on planning. Upstream work is planned in our repos under the `upstream` label.
// ponytail: counts accepted specs, not "accepted and not yet built"; subtract built ones once build PRs
// link their spec PR.
const READY = {
  own: "user:ofri-peretz user:whylikedis -label:upstream",
  upstream: "user:ofri-peretz user:whylikedis label:upstream",
  ringosec: "user:ringosec",
};
function readyQueue(since) {
  const d = gql(
    Object.entries(READY)
      .map(([k, q]) => `${k}:search(type:ISSUE,first:0,query:${JSON.stringify(`is:pr is:merged label:spec-accepted merged:>=${since} ${q}`)}){issueCount}`)
      .join("\n"),
  );
  return Object.fromEntries(Object.keys(READY).map((k) => [k, d[k].issueCount]));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2);
  const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
  const fixture = opt("--fixture");
  const raw = fixture ? JSON.parse(readFileSync(fixture, "utf8")) : null;
  const band = JSON.parse(readFileSync(BAND, "utf8"));
  const now = raw?.now ?? Date.now();
  const start = cycleStartOf(now, band.cycleStart);
  const startDay = new Date(start).toISOString().slice(0, 10);
  const wins = raw?.windows ?? windows(start);
  const segs = {};
  const data = { now, windows: wins, red: {} };
  for (const k of Object.keys(SEGMENTS)) {
    segs[k] = segment((data[k] = raw?.[k] ?? query(k, wins, startDay)), wins);
    if (data[k].c)
      segs[k].cycle = cycleOf(segs[k].rows.at(-1).merged, data[k].c.issueCount, (now - start) / DAY);
    if (argv.includes("--red"))
      segs[k].red = redCauses((data.red[k] = raw?.red?.[k] ?? redQuery(k, startDay)));
  }
  const ready = raw ? (raw.ready ?? null) : (data.ready = readyQueue(wins.at(-1)[0]));
  if (opt("--save")) writeFileSync(opt("--save"), JSON.stringify(data));
  const late = [
    ...behind(segs, band),
    ...Object.entries(band.readyMin ?? {})
      .filter(([k, min]) => ready?.[k] != null && ready[k] < min)
      .map(([k, min]) => `ready ${k}: ${ready[k]} accepted specs < ${min}`),
  ];
  if (argv.includes("--missed"))
    console.log(JSON.stringify(missed(segs)));
  else if (argv.includes("--json"))
    console.log(JSON.stringify({ cycleStart: startDay, segs, ready, behind: late }, null, 2));
  else
    for (const [k, s] of Object.entries(segs)) {
      console.log(
        `\n## ${k}: trend doubling ${s.trendDoublingDays ?? "n/a"} days, last window ${s.lastWindowDoublingDays ?? "n/a"} days` +
          (s.cycle ? `; cycle from ${startDay}: ${s.cycle.toDate} of ${s.cycle.target} (pace ${s.cycle.pace})` : ""),
      );
      console.table(s.rows);
      if (s.red)
        console.log(`red merges this cycle, top checks: ${s.red.slice(0, 5).map(([n, c]) => `${n} ×${c}`).join(", ") || "none"}`);
    }
  if (late.length)
    console.error(`slower than the pace band: ${late.join("; ")}`);
  if (argv.includes("--check") && late.length) process.exit(1);
}
