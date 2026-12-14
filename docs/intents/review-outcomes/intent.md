# Intent — double merged PRs every 30 days, with review graded by outcomes

**Status:** draft · **Opened:** `2026-12-13` · **Owner:** `@ofri-peretz`

> Baseline and mechanism map: `docs/ai-sdlc/REVIEW-VS-ANTHROPIC.md`
> (`npm run ai-sdlc:review -- --check`, interlace#568). Builds on
> [`factory-metrics`](../factory-metrics/intent.md), whose escaped-defect and rework metrics this
> makes concrete for review.

---

## What is wanted

Every band in `.sdlc/bands/review.json` passes. The numbers Anthropic publishes that we cannot
measure yet get measured and banded:

| Measure                             | Anthropic   | Us today                           | Target          |
| :---------------------------------- | :---------- | :--------------------------------- | :-------------- |
| Escaped defects per 1,000 merges    | 1.6 reverts | 7.4 (upper bound)                  | ≤ 1.6           |
| Reviewer recall on real incidents   | about 80%   | not measured                       | ≥ 80%           |
| First push → production, median     | 8 h         | not measured                       | ≤ 4 h           |
| PRs with a recorded agent verdict   | all         | 83% visible                        | all, every repo |
| High-risk paths reviewed by a human | always      | ~490 of ~495 workflow PRs had none | always          |

We are already level or ahead on doubling time (44 vs 45 days), time to merge (0.5 h vs 2 h) and
review rounds (1.3 vs 1.32). The same band holds those.

### Pace: double every 30 days in each segment

Anthropic doubled roughly every 45 days. We are smaller, so the target is 30, met separately in
each of three segments that are never summed (`npm run ai-sdlc:pace`, band `.sdlc/bands/pace.json`):

| Segment        | Search                                                         | Quality measure                         |
| :------------- | :------------------------------------------------------------- | :-------------------------------------- |
| Our own OSS    | `user:ofri-peretz user:whylikedis`, bots excluded              | escaped defects, reverts per 1,000      |
| Upstream OSS   | `author:ofri-peretz`, minus our orgs, ringosec and work orgs   | merged per opened, closed unmerged      |
| ringosec       | `user:ringosec`, bots excluded                                 | security findings caught before merge   |

SnappyGifts and lanaihq PRs are employment, not OSS, and are counted nowhere. They were about a
third of the "upstream" PRs we counted before.

Baseline, merged PRs in public repos per 30-day window ending 2026-12-13 (oldest first). Public only,
because the Actions token that runs the daily report cannot see private repos:

| Segment  | Windows                              | Trend (120 d) | Last window | Backlog at end | Median to merge |
| :------- | :----------------------------------- | :------------ | :---------- | :------------- | :-------------- |
| Own OSS  | 115, 54, 364, 761, 798, 654, 1,732   | 92 d          | 21 d        | 4 → 14         | 0.1 h → 0.2 h   |
| Upstream | 0, 0, 5, 4, 0, 3, 255                | 18 d          | 5 d         | 17 → 329       | 14.7 h          |
| ringosec | no PRs yet                           | n/a           | n/a         | 0              | n/a             |

Growth is healthy when the count doubles while the backlog and the median time to merge stay
flat. Own OSS is healthy: its backlog and time to merge held while the count nearly tripled.
Upstream is not: the backlog grew about 19x and only 40% of PRs opened that month merged, so the
maintainers' review queue is the bottleneck. The lever is fewer open PRs per repo and a follow-up
on each one before opening the next, not more PRs.

Holding 30 days means at least 4,146 own-OSS merges in the window ending 2027-01-12.

**Levers that cut no gate:** fewer required approvers, auto-merge by default, agent review as
the merge gate, and humans only at the two AI-SDLC gates (spec accepted, Deploy).

### Counting rules beside Anthropic's

| Rule              | Anthropic (claude.dev, 2026-12-08)                                                 | Ours                                                        | Differs                                                                                              |
| :---------------- | :--------------------------------------------------------------------------------- | :---------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| Unit              | "merged changes", not defined further                                              | merged PRs, bot authors excluded                            | Assumed equal; their bot handling is not stated                                                      |
| Scope             | one company-wide total across web, desktop, mobile and CLI repos                   | three segments, never summed                                | Ours is stricter: a fast segment cannot carry a slow one                                             |
| Headcount         | not stated                                                                         | one human plus agents in every segment                      | So per contributor equals per segment for us; no per-engineer comparison is possible                 |
| Window            | weekly, 2026-06-01 to 2026-11-15, one incomplete week left out                     | 30-day windows, last seven                                  | Coarser: a month smooths the weekly noise                                                            |
| Doubling          | "roughly every 45 days"; the method is not stated; its endpoints give 44           | log-linear fit over the last 120 days, last window beside   | Assumed: they used endpoints. We fit, so a single spike cannot pass the band                         |
| Reverts           | merged reverts per 1,000 merged changes; fix-forwards not counted                  | PRs titled "revert" per 1,000 merged                        | Same rule. `ai-sdlc:review` also counts fix-forwards, which is stricter                              |
| Time to land      | median from opened to merged                                                       | same, from the newest 100 merged in each window             | Sampled when a window has more than 100                                                              |
| Human review      | ≤ 1 human = the author plus anyone who approved the final commit; 96% met this     | not counted yet                                             | Gap: needs a reviews pull, item 5 below                                                              |
| Recall            | "close to 80%" of the real incidents in their eval; eval set not described         | not measured                                                | Gap: items 3 and 4 below                                                                             |

## Why now

Anthropic published its review numbers on 2026-12-08 as the bar for review at this pace. Ofri set
a faster target for us: double merged PRs every 30 days in each segment. We merge as fast as they
do, but escaped defects run about 4x theirs. Our review has no outcome data, so
nothing tells it what it misses.

## Constraints

- Zero dependencies: `gh` and `node:` only, like the rest of `scripts/ai-sdlc/`.
- A human sets the bands; the scheduled run never edits them.
- The GitHub API budget stays capped: one cached pull per daily run.
- Low-risk PRs keep landing on green with no human.

## Changes, smallest first

1. **Every review leaves a verdict.** On a clean pass the review posts a check-run summary or a
   one-line "no findings" note, so silent passes count. Coverage then gets a band.
2. **Review is a required check** in every repo, and whylikedis lands through PRs, not on `main`.
3. **An outcome log.** A scheduled job writes `.sdlc/outcomes.jsonl`: each fix-forward or revert,
   the PR it blames, confirmed from the diff instead of the text heuristic.
4. **An eval set from the log.** Replay the review on each blamed PR's diff. Recall is the share of
   defects the review flagged. Band it at ≥ 80%.
5. **Risk tiers.** `.sdlc/risk.yaml` lists always-human paths: `.github/workflows/**`, secrets and
   credentials, auth, billing, release config. A PR touching one waits for a human approval;
   everything else keeps landing on green.
6. **Deploy clock.** Record merge → npm publish or Vercel production per repo, and band the median.
7. **Daily outer loop.** One scheduled run refreshes outcomes, re-scores recall, runs `--check`,
   and opens an intent when a band breaches, the Maintain → Plan path we already use.

## Decisions for a human

- Item 5 puts about 500 workflow PRs a half-year at human speed. Which paths are in, and is one
  human enough?
- Item 2 needs whylikedis to move to PRs. agents and whylikedis also need rulesets, which need a paid
  plan or a public repo.

## Success criteria

- `npm run ai-sdlc:pace -- --check` exits 0: every segment with a baseline doubles in ≤ 30
  days over 120 days, while its backlog at window end and its median time to merge stay within
  1.5x of their 2026-12-13 baseline.
- Upstream backlog falls back under 50 open PRs, with merged per opened at or above 60%.
- ringosec merges its first PR through review, and the segment gets a baseline.
- `npm run ai-sdlc:review -- --check` exits 0 on its scheduled run four weeks in a row, with recall,
coverage and deploy time inside the band.
