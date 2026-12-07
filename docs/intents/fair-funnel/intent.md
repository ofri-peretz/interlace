# Intent — the funnel earns money without dark patterns, and the library ships safe defaults

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (fair-funnel)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-45, ENG-46, ENG-47, ENG-48, ENG-49, ENG-51, ENG-52, ENG-54, ENG-55, ENG-56, ENG-57, ENG-58, ENG-59, ENG-60, ENG-61, ENG-62, ENG-63, ENG-64, ENG-65.

## What is wanted

Overlays need an explicit dismiss, consent toggles default off, decline copy has no guilt
wording, no fake urgency, counts come from a source, and the first paid step is never
pre-selected. Most of this is enforceable in `packages/ui` defaults and props.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit, unit: `Dialog`/`Banner` without a dismiss path fails to type-check or render
  (ENG-54, ENG-65); consent `Checkbox` defaults to unchecked (ENG-55).
- Presubmit, static: a guilt-copy word list on decline buttons (ENG-60); countdown components
  require an end timestamp prop (ENG-56).

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
