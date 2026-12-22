# Intent: thread-signature

## Problem

`BRAND_PHILOSOPHY.md` gives Interlace one idea, **one thread, every scale**, but the everyday
components don't carry it. With the logo cropped out, Tabs, Button, Card, EmptyState and Hero
read as stock shadcn: a raised pill, a flat fill, a resting shadow, an empty icon slot.

Evidence: `grep -lE 'strand|ThreadMark' packages/ui/src/primitives/{tabs,card}.tsx packages/ui/src/primitives/button-variants.ts packages/ui/src/patterns/{empty-state,hero}.tsx`
prints nothing on `main` at 9f5e6af95.

## Outcome

1. Each of the five components carries one thread device, or is declared quiet.
2. `npx vitest run --root packages/ui __tests__/thread-signature.test.tsx` passes, and fails on 9f5e6af95.
3. No public prop is renamed or removed.
4. Reduced motion, forced colours, AA contrast and the 320px floor hold: the existing locks stay green.

## Out of scope

- New components, and new motion beyond **draw** and **decode**.
- Inputs, labels, dialogs and tables: they stay quiet on purpose.
