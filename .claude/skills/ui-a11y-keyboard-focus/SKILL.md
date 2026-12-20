---
name: ui-a11y-keyboard-focus
description: Keyboard, focus and tab order for packages/ui. Use when a component is interactive, opens an overlay, or moves focus.
---

# Keyboard and focus

- Reach and operate everything with the keyboard alone: Tab order follows reading order, Enter/Space activate, Escape closes, arrows move inside composites (roving tabindex or `aria-activedescendant`, one of them).
- A positive `tabindex` is flagged by axe in the storybook gate. A scrollable region that holds no focusable child gets `tabindex="0"` and a name.
- Overlays trap focus while open, restore it to the trigger on close, and hide the rest from assistive tech. Base UI primitives do this; do not rebuild it.
- The focus ring is the shared one from `styles/structure/focus.css`; `outline-none` needs a replacement ring. Locks: `focus-ring-strength-lock`, `forced-colors-focus-lock`, `hover-focus-twin-lock` (hover and focus look alike).
- Targets are at least 24px (WCAG 2.2); touch surfaces 44px.
- A change of focus never happens on hover or on input, only on an action the user took.

Verify: tab through the story by hand, then add a `play` step that does it (`ui-storybook-play-vrt`). Keyboard locks to extend: `overlay-nav-keyboard-lock`, `combobox-command-keyboard-lock`.
