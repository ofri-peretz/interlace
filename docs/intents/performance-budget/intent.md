# Intent — pages render their first meaningful content fast, measured where it runs

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (performance-budget)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-1, ENG-7, ENG-41, ENG-80.

## What is wanted

Server-rendered first content, Core Web Vitals at p75 within budget, OG images cached and
rendered without a headless browser.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit stays fast (FAST-CI): only a static check that each route's first content is not
  client-only (ENG-7).
- Post-submit, daily: Lighthouse CI on the deployed routes against a budget file; a breach opens
  a `post-submit` issue (FAST-CI ladder rung 5). Field p75 from Vercel Speed Insights, weekly.

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
