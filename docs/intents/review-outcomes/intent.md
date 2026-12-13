# Intent — review graded by outcomes, ahead of Anthropic's published numbers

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

## Why now

Anthropic published its review numbers on 2026-12-08 as the bar for review at this pace. We merge
as fast as they do, but escaped defects run about 4x theirs. Our review has no outcome data, so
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

- 
`npm run ai-sdlc:review -- --check` exits 0 on its scheduled run four weeks in a row, with recall,
coverage and deploy time inside the band.
