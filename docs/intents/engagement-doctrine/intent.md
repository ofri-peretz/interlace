# Intent — engagement, delight and funnel rules for every Interlace app, checked on every push

**Status:** draft · written 2026-12-06. A human accepts at Design→Build (`spec-accepted`); this
intent has not been accepted. Lives at `docs/intents/engagement-doctrine/intent.md` with
`spec.md` and `gaps.md` beside it.

## What is wanted

One doctrine, [`ENGAGEMENT_PHILOSOPHY.md`](../../philosophies/ENGAGEMENT_PHILOSOPHY.md), that turns
twenty years of engagement, "wow effect" and funnel practice into rules an agent can check:
80 catalogue rules (ENG-1..80), each with a source and a year, plus 15 rules (ENG-81..95) taken
from what leading OSS design-system teams enforce (Carbon, Atlassian, Primer, Storybook, Motion).

Its core rule: earn delight, then monetize without manipulating. Usability first, then delight,
then persuasion, and never a dark pattern (ENG-54..66).

Three of its rules are enforced on every push by `scripts/check-engagement.mjs`:

1. **ENG-75.** JS-driven motion (`requestAnimationFrame`, `motion`, `framer-motion`, `.animate(`)
   reads the reduced-motion setting. CSS motion is already clamped by the preflight.
2. **ENG-2, ENG-8.** Every app declares its activation event and primary CTA in
   `apps/<app>/ENGAGEMENT.md`, so a new app cannot ship without naming them.
3. **Doctrine integrity.** Rule ids run without gaps, and every rule cites a year, or is marked
   `inference | hypothesis`.

## Why now

The npm redesign (`apps/npm`, commit c3acbb6b) showed the kit has motion primitives but no shared
answer to "what is this page's one action, and how do we know someone got value". The existing
UX, MOTION and CTA philosophies cover craft; none covers the funnel or names what is forbidden.

## Affected users and systems

- People who use Interlace apps: fewer dead ends, one clear next step, no manipulation.
- Agents and authors of new apps: `ENGAGEMENT.md` is required by the pre-push hook and CI.
- `packages/ui`: the gap list in [`gaps.md`](./gaps.md) drives later loop iterations.

## Constraints

- Interlace UI only. Respect `prefers-reduced-motion`.
- Claims need sources; a rule without one is marked `hypothesis`.
- `apps/npm` and `packages/ui/src/charts/xy-chart.tsx` belong to the redesign session until it
  merges; their gaps are recorded, not fixed (allowlist entry G1).
- No analytics vendor is added. Activation events are declared, not emitted, until a later intent.

## Success criteria

- `npm run check:engagement` passes on main and fails on the unfixed state (proved: before this
  change it reported 5 problems).
- `npm run check:engagement:test` covers each rule's pass and fail cases and the allowlist.
- Every entry in `scripts/check-engagement.allow.json` names a gap in `gaps.md`; an entry that
  starts passing fails the check until it is removed.

## Open questions

- Which analytics, if any, may emit the activation events? Default: none until an intent names one.
- DSA applicability to a free developer site (ENG-66) needs legal sign-off.
