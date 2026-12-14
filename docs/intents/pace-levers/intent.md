# Intent — agents build faster every month, and faster again the day a stronger model ships

**Status:** draft · **Opened:** `2026-12-14` · **Owner:** `@ofri-peretz` · from Ofri, 2026-12-13/14:
"double our PRs every 30 days", per segment, against Anthropic's 45
([claude.dev/blog/our-prs-doubled-every-45-days](https://claude.dev/blog/our-prs-doubled-every-45-days)),
and "build systems that will allow agents to build faster, especially when stronger models will arrive."

## What is wanted

Each of the three segments (own OSS, upstream, ringosec) doubles its merged PRs every 30 days or
faster, with checks green on 90% or more, and a stronger model turns into more merged PRs the same day it
ships, not after a week of hand edits.

## Why now

The model is not what limits us. The systems around it are. A stronger model writes the same PR faster, but
it waits just as long on a busy machine, a red check nobody trusts, an empty queue of accepted specs, or a
maintainer who closes the PR. Today's `node scripts/ai-sdlc/pace.mjs --json` (2026-12-14):

| Segment  | Merged, last 30 d | Trend doubles every | Checks green | Merged / opened | Open at end |
| :------- | ----------------: | ------------------: | -----------: | --------------: | ----------: |
| own OSS  |             1,749 |             89 days |        67.8% |           96.2% |          16 |
| upstream |               257 |             18 days |        64.2% |           40.1% |         345 |
| ringosec |                 0 |                   — |            — |               — |           0 |

- **own OSS** fails the 30-day band (`pace.mjs --check` exits 1). Green fell from 92.7% (Aug) to 18.9% (Oct).
  When checks are red, auto-merge can't be trusted, so a human ends up reading every PR.
- **upstream** grows fast but lands only 2 PRs in 5. That leaves 345 PRs waiting on other people.
- **ringosec** has no PRs, so its clock has not started. Its commits go straight to `main`
  (`8834f52`, 2026-12-14).
- **The machine:** the burgee cross-spawn fix (2026-12-13) waited more than 2 hours for load to drop and
  still timed out its pre-push suite. That was a gate tripping on machine load, not on the code.
- **New models:** nothing tells us, on our own work, whether a new model is better. Switching means editing
  every workflow and agent file by hand.

## Success criteria

Checked by commands, each one red today:

1. `node scripts/ai-sdlc/pace.mjs --check` exits 0. Each segment with a history passes three checks:
   - its trend doubles in 30 days or less;
   - at least 90% of merged PRs had every check green;
   - upstream only: at least 60% of opened PRs merge.
2. `pace.mjs --json` reports a **Ready queue** of at least 6, so agents never sit idle at the human gate.
3. `npm run ai-sdlc:model-eval -- --model <id>` scores any model on our own closed intents. The model
   every workflow and agent runs is set in one file, so switching to a better model is a one-line PR the
   same day it ships.
4. `node scripts/ai-sdlc/required-checks.mjs --check` exits 0. Every check that has been stable on `main`
   for 30 days is required, so auto-merge can't merge past it.
5. `ringosec/foundation` `main` takes changes only through PRs.

## Constraints

Out of scope:

- Pre-push that fails on the code, not the machine: that work is in
  [`harness-pre-push-budget`](../harness-pre-push-budget/intent.md), which this intent depends on and
  does not repeat. The burgee heavy-job queue (`feat/hookset-heavy-queue`) is its first part.
- Grading review by outcomes: covered by [`review-outcomes`](https://github.com/ofri-peretz/interlace/pull/570).
- Adding fake PRs to hit the number. A PR counts only if it is merged and green. Bots are excluded, as
  `pace.mjs` already does.
- Training or fine-tuning a model. This intent only measures models and switches between them.

## Domain terms

**Segment**, **Gate**, **Ratchet**, **Skill eval**, **Human gate** (existing). New, added to `GLOSSARY.md`:
**Ready queue** and **Model eval**.
