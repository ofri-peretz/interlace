# Intent — the scorecard measures the factory, not only the tokens

**Status:** draft · **Opened:** `2026-11-29` · **Owner:** `@ofri-peretz`

> Gap 4 of [`software-factory/`](../software-factory/intent.md). Extends
> `scripts/ai-sdlc/scorecard.mjs` (`npm run ai-sdlc:score`), described in
> [AI-SDLC.md § Measure](../../ai-sdlc/AI-SDLC.md#measure-how-claude-is-doing).

---

## What is wanted

`npm run ai-sdlc:score` reports, per repo over the window it already takes (`--days`):

| Metric                          | Direction | Source                                                                     |
| :------------------------------ | :-------- | :------------------------------------------------------------------------- |
| lead time, intent → public      | ↓         | intent `Opened:` date to the npm publish (or deploy) that ships it         |
| human minutes per merged change | ↓         | session logs (user turns) plus PR review events                            |
| rework rate                     | ↓         | merged PRs reverted or followed by a `fix` touching the same files in 14 d |
| escaped defects                 | ↓         | intents opened by post-publish smoke, holdouts on `main`, or user issues   |
| tokens per shipped intent       | ↓         | the existing token totals, grouped by the intent a PR names                |
| holdout satisfaction            | ↑         | burgee `holdout-scenarios` PR check                                        |
| replay rate                     | ↑         | burgee `evidence-bundle` replayer                                          |

Each metric has one command that prints it and a committed ratchet, so a regression fails a
check rather than going unread.

## Why now

The scorecard today measures cost (start context, cache hit, input tokens per merged PR) and
velocity (merged PRs). Neither says whether the work was right or how long a change took to reach
a user. A factory whose humans read scores needs scores for quality and flow, or the scores it
publishes argue speed without evidence of correctness (PRINCIPLES rule 4).

## Affected users and systems

- `scripts/ai-sdlc/scorecard.mjs` and its tests in `scripts/ai-sdlc/ai-sdlc.test.mjs`.
- [`BASELINE-2026-11-25.md`](../../ai-sdlc/BASELINE-2026-11-25.md) gains a new baseline once the
  metrics first read.
- Every audited repo, read through `gh` and local session logs as today.

## Constraints

- Nothing leaves the machine that does not already (session logs stay local).
- No new dependencies; `node:` built-ins and `gh` only.
- A metric with no data reads `n/a`, never `0`: an absent reading must not pass a ratchet.
- PRs must name their intent for grouping; a PR that names none counts as "unattributed" rather
  than being dropped.

## Success criteria

- `npm run ai-sdlc:score -- --json` includes all seven metrics per repo, each `n/a` or a number.
- `npm run ai-sdlc:test` covers each metric with a fixture, including one that proves an empty
  source reads `n/a`.
- A ratchet file per metric exists, and a test proves the check fails when a fixture regresses it.

## Open questions

- How does a PR name its intent so grouping is mechanical: a trailer (`Intent: <slug>`), the
  branch name, or a link in the body?
- Which window and noise allowance do the ratchets use, so a single slow week does not fail them?
