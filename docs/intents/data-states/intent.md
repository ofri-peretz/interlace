# Intent — every data component shows loading, empty, error and populated honestly

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (data-states)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-12, ENG-13, ENG-17, ENG-18.

## What is wanted

Data components ship four stories (loading, empty, error, populated). "No results" never shows
while a request is in flight; errors name the problem in words, not a bare code.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit, static: a data component (takes `data`/`rows`/`items`) without the four named
  stories fails (ENG-12).
- Presubmit, play tests for ENG-13 and ENG-17; a lint on error strings for ENG-18.

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
