# Spec — pace-cadence

**Status:** draft, waiting for `spec-accepted`.

## Design

- **The day is the feedback loop, not the month.** A cycle is a fixed 30 days from 2026-12-14. Its
  target per segment is twice the last cycle's merges, and its pace is `target × days gone / 30`.
  The daily `review-pace` run already fails on `--check`, so it fails the day a segment falls
  behind. Rejected: a monthly retro on its own, which finds a miss 30 days late.
- **Each segment's biggest gap gets a mechanism, not a reminder.**
  - **Own:** the red-check ranking.
  - **Upstream:** the shepherd sweep and a backlog band.
  - **Ringosec:** the ready-queue floor, counted per segment.

Next cycle's targets (2026-12-14..2027-01-13): own **3570** (119/day), upstream **570** (19/day),
ringosec **80** (3/day).

## Rejected alternatives

- A monthly retro on its own: it finds a miss 30 days late.
- Calendar-month cycles: they are 28 to 31 days long, so cycles are not comparable.
- Counting commits or lines: they can be inflated without anything shipping. Only merged PRs count.

## Steps

1. **Cycles and run-rate.**
   - Files: `scripts/ai-sdlc/pace.mjs`, `.sdlc/bands/pace.json` (`cycleStart: "2026-12-14"`),
     `ai-sdlc.test.mjs`.
   - Windows step back from the current cycle's start. `--json` gains
     `segs.<seg>.cycle {target, toDate, pace}`, and `--check` adds `behind: <seg> N < pace M`.
   - Proof: `node scripts/ai-sdlc/pace.mjs --json | node -e "process.exit(JSON.parse(require('fs').readFileSync(0)).segs.own.cycle ? 0 : 1)"`.
     It exits 1 today.
2. **Red-check ranking.**
   - Files: `pace.mjs`, test.
   - `--red` prints, per segment, the failing check names of red merges in the cycle, by count.
     The daily summary includes the top 5.
   - Proof: `node scripts/ai-sdlc/pace.mjs --red`. It fails today as an unknown flag.
   - Each week the top cause gets a fix PR, and the PR carries a check proven red on the unfixed
     state (rule 4).
3. **Upstream backlog band.**
   - Files: `pace.json` (`upstreamBacklogGrowthMax: 0`), `pace.mjs`, test.
   - `--check` fails when upstream `backlogAtEnd` exceeds the last cycle's.
   - Proof: the test fixture with backlog 345 > 18 is red before the step.
4. **Upstream shepherd.**
   - Files: the `pr-shepherd` scheduled task, plus a `-user:ofri-peretz -user:ringosec -user:whylikedis`
     sweep.
   - For each open upstream PR:
     - failing CI or conflicts: push a fix to our fork branch;
     - review threads: draft the reply into `~/repos/.decisions/QUEUE.md` (see decision 2);
     - no maintainer response in 21 days: list it for Ofri.
   - Proof: `pace.mjs --json` upstream `backlogAtEnd` is lower at the next cycle close than 345.
5. **Ready queue per segment.**
   - Files: `pace.mjs`, `pace.json` (`readyMin: {own: 3, upstream: 1, ringosec: 2}`), test.
   - Proof: `--json` has `ready.ringosec`. That key is missing today.
6. **Miss turns into an intent.**
   - Files: `.github/workflows/review-pace.yml`.
   - On the first run of a new cycle, for each segment that missed, open an issue labelled `intent`
     with that segment's row and its top red causes. Skip when an open one already exists.
   - Proof: `grep -c "gh issue create" .github/workflows/review-pace.yml` prints 0 today.

## Checks

- `node --test scripts/ai-sdlc/ai-sdlc.test.mjs`. Steps 1, 3 and 5 each add a fixture case, run red
  before the code.
- The daily `review-pace` run: `--check` is the gate, red today and red each day a segment is
  behind.

## Open decisions (default in bold)

1. **Cycle anchor:** **2026-12-14**, the day the goal was set. The alternative, calendar months,
   gives uneven 28–31-day cycles.
2. **Upstream review replies:** these are public comments under Ofri's name, so by AUTONOMY.md they
   are his.
   - **Default: code pushes to our fork branches are automatic; replies are drafted to QUEUE.md for
     Ofri to send.**
   - Allowing the shepherd to post replies itself would be the biggest single upstream lever.
3. **Doubling compounds:** own needs ~28,500 merges/cycle by cycle 4.
   - **Keep the target as set and report it.** Revisit when own's green rate is ≥90%, so we never
     buy doubling with red merges.
4. **Ringosec ready floor 2:** **Ofri writes or accepts at least 2 ringosec intents per cycle**.
   Agents draft them from the Ringo product notes.
