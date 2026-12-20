---
name: ui-a11y-motion-states
description: Motion, reduced motion and every visible state for packages/ui. Use when a component animates, loads, errors or is disabled.
---

# Motion and states

- Motion explains a change (something appeared, moved, finished). Decoration that loops is cut.
- Durations and easings come from `styles/structure/motion.css` tokens, in CSS and in JS (`motion-token-lock`, `motion-script-token-lock`). No literal `200ms`.
- JS motion reads reduced motion. `check:engagement` fails one that does not.
- Under `prefers-reduced-motion: reduce` the end state is still shown; only the travel goes.
- Each component ships its states: default, hover, focus-visible, active, disabled, loading, error, empty. Disabled stays readable and says why where it can. Loading announces itself (`aria-busy` or a live region), errors name the field and the fix.
- Content survives 200% zoom, a 320px viewport and long strings without clipping.

Verify: locks `motion-contract-lock`, `motion-budget-lock`; a story per state; flip the OS reduced-motion setting once in Storybook.
