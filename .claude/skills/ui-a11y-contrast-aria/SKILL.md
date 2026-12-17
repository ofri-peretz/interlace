---
name: ui-a11y-contrast-aria
description: Contrast, names, roles and landmarks for packages/ui. Use when a component adds colour, text on a tint, an icon-only control or a landmark.
---

# Contrast and ARIA

Body text clears AA at minimum; aim for AAA. The locks hold AA.

- Pair tokens from `packages/ui/styles/brand/*.css`, never a literal hex. A tint (`bg-primary/10`) is a new colour: `composite-contrast-lock.test.ts` composites and measures every `bg-x/N` that shares an element with `text-x`.
- Run it: `npm run check:contrast`. It covers light and dark; `contrast-more-lock.test.ts` covers `prefers-contrast: more`.
- A surface over an unknown backdrop (a scrim over a user photo) cannot be computed. Exempt it in the lock with the reason, and look at a screenshot.
- Every control has an accessible name: visible text first, `aria-label` only for icon-only controls. Both present means the label must match the text (axe `label-content-name-mismatch`, run by the storybook gate).
- Native element before ARIA. A `div` with `role="button"` is a gap in the primitive, not a pattern.
- Two landmarks of one kind get distinct labels. Decorative icons are `aria-hidden`.
- Colour never carries state alone: pair it with text, an icon or a shape.

Verify: `npm run check:contrast`, then the story's axe run (`ui-storybook-play-vrt`).
