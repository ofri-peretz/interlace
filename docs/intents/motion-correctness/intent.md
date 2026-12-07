# Intent — motion is fast, interruptible and never the only signal

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (motion-correctness)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-21, ENG-74, ENG-76, ENG-77, ENG-79, ENG-82, ENG-84, ENG-85, ENG-88, ENG-91, ENG-94.

## What is wanted

Close the motion rules the static gate cannot see: easing from tokens, enter/exit curves,
no animation on high-frequency or keyboard-initiated changes, interruptible transitions, the same
end state under reduced motion, and the allowlisted layout transitions (gaps G2/G3).

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit, static: raw `cubic-bezier(`/`ease-in-out` in components fails (ENG-77); durations
  outside the 100-500 ms token band fail (ENG-76).
- Presubmit, Storybook `play` tests: toggle twice fast and assert the final DOM state (ENG-91);
  run under reduced motion and assert the same end state (ENG-88, ENG-74).

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
