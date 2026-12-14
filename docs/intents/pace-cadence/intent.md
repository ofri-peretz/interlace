# Intent — every 30 days, each segment merges twice what it merged the 30 days before

**Status:** draft · **Opened:** `2026-12-14` · **Owner:** `@ofri-peretz` · from Ofri, 2026-12-14:
"Please plan and design how we achieve our goals. every 30 days." Builds on
[pace-levers](../pace-levers/intent.md), which set the bands; this one is the loop that meets them.

## What is wanted

Each segment (own, upstream, ringosec) merges at least twice in every 30-day cycle what it merged in
the cycle before, and we learn on the day it falls behind, not 30 days later.

## Why now

`node scripts/ai-sdlc/pace.mjs --check` fails today on every segment (window 2026-11-14..2026-12-14):

| Segment  | Merged | Window before | Green | Merged / opened | Open at end |
| -------- | ------ | ------------- | ----- | --------------- | ----------- |
| own      | 1785   | 660           | 67.6% | 96.4%           | 16          |
| upstream | 285    | 3             | 63.2% | 38.8%           | 345         |
| ringosec | 40     | 0             | 65.0% | 97.6%           | 0           |

The bands say where we must be, but nothing says each day whether this window is on track.
`pace.mjs` measures rolling windows that end today, so there is no fixed window to aim at, and a
miss is found 30 days late. The causes are also known but unowned:

- **own:** we open and merge plenty, but one PR in three merges with a red check.
- **upstream:** we open fast, and 345 PRs sit open. Nothing works through them: `pr-shepherd` only
  watches our own repos.
- **ringosec:** the ready queue holds 3 accepted specs across all segments (the floor is 6), so
  agents run out of work they can start without Ofri.

## Success criteria

- Windows are fixed 30-day cycles from 2026-12-14. `pace.mjs` prints each segment's target for the
  current cycle (twice the last cycle's merges) and whether merges to date keep pace with it.
  `--check` fails the day a segment falls behind, not 30 days later.
- `pace.mjs --red` names the checks that fail most often, so the top cause of each red merge is
  the next thing fixed.
- The open upstream backlog shrinks every cycle. `--check` fails when it grows.
- When a cycle closes on a miss, the daily run opens an intent for the segment that missed. That
  is Maintain writing back to Plan, as AI-SDLC requires.

- `node scripts/ai-sdlc/pace.mjs --check` is green on the last day of a cycle.

## Constraints

- Doubling never comes from red merges: the green floor (90%) holds alongside the doubling band.
- Upstream review replies are delegated to the shepherd (Ofri, 2026-12-14, spec decision 2); other
  public text under Ofri's name stays his.

## Out of scope

- Raising agent capacity on this machine (the heavy-job queue, burgee#2094, and required checks,
  pace-levers step 4, already cover it).
- Choosing which product work ringosec builds. That stays with Ofri, through accepted specs.
- Counting anything other than merged PRs: lines, commits and issues do not count.

## Domain terms

Segment, Window, Ready queue, Green rate (GLOSSARY.md). New: **Cycle**, added to GLOSSARY.md.
