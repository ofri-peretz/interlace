# Intent — charts are readable without sight, color or hover

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (chart-a11y)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-25, ENG-26, ENG-27, ENG-61, ENG-67, ENG-69, ENG-71, ENG-72.

## What is wanted

Blocked until the npm comparison redesign lands (it owns `apps/npm` and `xy-chart.tsx`).
Then: chart props reject 3D/radial/pie, every chart has a text summary and table alternative,
legend toggles are buttons with `aria-pressed`, series meet 3:1 and are not told apart by color
alone.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit, unit and axe on chart stories; a type-level reject of disallowed chart kinds
  (ENG-25); a contrast test over the series palette (ENG-71).

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
