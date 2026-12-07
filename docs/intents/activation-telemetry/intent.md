# Intent — the funnel is measured from one event schema, with no new dependency

**Status:** draft · written 2026-12-07 from the rule catalogue in
[ENGAGEMENT_PHILOSOPHY.md](../../philosophies/ENGAGEMENT_PHILOSOPHY.md). Not accepted: a human accepts at
Design→Build. Until a check lands, each rule below reads `planned (activation-telemetry)` in the catalogue, and
`check:engagement` rule H keeps that label honest.

## Rules covered

ENG-4, ENG-8, ENG-9, ENG-11, ENG-32, ENG-34, ENG-37, ENG-42, ENG-44, ENG-50.

## What is wanted

1. A zero-dependency `track(name, props)` in `packages/ui` that dispatches a DOM `CustomEvent`
   (`interlace:track`). Components emit; they never import an analytics vendor.
2. Each app wires one adapter (Vercel Web Analytics today) that listens for that event. Swapping
   the vendor touches one file per app.
3. One events schema (`docs/events.md` or a typed map) names every event, its stage (AARRR) and
   its props. The activation event named in each `ENGAGEMENT.md` is in it.
4. A weekly post-submit job computes the five AARRR numbers and median time-to-value.

## Why now

On 2026-12-07 rule H of `check:engagement` relabelled these rules from `auto` to `planned`: the
doctrine names them, but no check holds them yet. Each one that lands here turns back to `auto`.

## Success criteria

- Presubmit, static: every `track('…')` call names an event in the schema, and every app's
  activation event is in the schema (extend `check-engagement.mjs`).
- Presubmit, unit: `track` dispatches the event and is a no-op on the server.
- Post-submit: the weekly report job; a missing number opens a `post-submit` issue.

## Constraints

Anything in `apps/npm` or `packages/ui/src/charts/xy-chart.tsx` while the redesign session owns
them. No new runtime dependency (PRINCIPLES.md).
