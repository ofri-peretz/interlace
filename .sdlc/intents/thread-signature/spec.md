# Spec: thread-signature

Direction accepted by the owner on 2026-12-22, in chat. The `spec-accepted` label stays theirs to apply.

## Design

A component carries the thread where meaning crosses: what is selected, what is about to be acted
on, what is missing. Everything else is quiet. The structure ships to every consumer; the colour
comes from `--strand-a` and `--strand-b`, so a fork retunes it in one place.

| Component  | Device                                                  | Drawn when              |
| ---------- | ------------------------------------------------------- | ----------------------- |
| Tabs       | one strand under the tab, on a flat ruled list          | selected                |
| Button     | the woven pair along the edges, `default` variant only  | hover, keyboard focus   |
| Card       | one strand along the top edge; no resting shadow        | its `CardLink` is hovered or focused |
| EmptyState | a loose `ThreadMark` in the icon slot                   | no `icon` is given      |
| Hero       | a mono eyebrow led by a woven `ThreadMark`              | an eyebrow is given     |

Lines are borders scaled on one axis: no layout shift, no script, and forced colours keep them.

Rejected: a shared "strand" utility or component. Five short class lists don't earn a sixth
registry item. Rejected: weaving every Button variant, which would put several accents in one view.

## Steps

1. Lock and build the five devices. Files: `packages/ui/__tests__/thread-signature.test.tsx` and the
   five components. Proof: `npx vitest run --root packages/ui __tests__/thread-signature.test.tsx`
2. Roll out by family, one PR each, extending the same test file. Proof: the same command.
3. Make it part of the process: every component declares its device or `quiet`.
   Files: `packages/ui/CONVENTIONS.md`, a signature lock. Proof: `npx vitest run --root packages/ui`

## Checks

- `npm run typecheck`, `npm run lint`, `npm run check:spacing`
- Screenshots at 390 and 1280, light and dark

## Open decisions

- The heading face stays on `--font-heading: var(--font-body)` until the Storybook font question is settled.
