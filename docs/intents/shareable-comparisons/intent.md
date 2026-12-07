# Intent — a comparison is a URL worth sharing, and what we publish stays valid

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (shareable-comparisons)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-14, ENG-36, ENG-38, ENG-39, ENG-40, ENG-43.

## What is wanted

Blocked on the npm redesign for the comparison URL itself. The URL encodes full state, serves
an `og:image` of the chart, and badges link back to it. Snippets copy-paste-run; the changelog
has no gap over 30 days; links, canonical URLs and OG tags are validated.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit: a round-trip test (state → URL → state) (ENG-39); a link and OG-tag check on the
  built site (ENG-38).
- Post-submit, daily: snippet smoke test (ENG-14) and changelog freshness (ENG-36).

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
