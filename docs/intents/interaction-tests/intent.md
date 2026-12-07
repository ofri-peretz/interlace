# Intent — every interactive component proves its feedback in a play test

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (interaction-tests)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-15, ENG-16, ENG-19, ENG-23, ENG-28, ENG-29, ENG-30, ENG-68, ENG-70, ENG-81.

## What is wanted

Each component with state or event handlers has a Storybook story whose `play` function drives
it by pointer and keyboard and asserts the visible, non-color feedback: pressed, loading,
disabled, sort state, `aria-pressed`, Esc to dismiss.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit, static: a component file with `onClick`/`useState` and no story with a `play`
  function fails (ENG-81), with a shrinking allowlist.
- Presubmit, the existing Storybook test runner executes the `play` functions.

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
