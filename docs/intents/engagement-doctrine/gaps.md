# Gaps — packages/ui and apps/npm scored against ENGAGEMENT_PHILOSOPHY

Scored 2026-12-06 on `origin/main` 96a986ef (`packages/ui`) and c3acbb6b (`apps/npm` redesign).
Each gap names a rule and a place. Fixed gaps move to the bottom with the PR that fixed them.

## Open

| Gap | Rule           | Where                                                                                                                                                            | Finding                                                                                                                            | Fix                                                                                 |
| --- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| G1  | ENG-2, ENG-8   | `apps/npm/ENGAGEMENT.md`                                                                                                                                         | Missing; allowlisted while the redesign session owns `apps/npm`.                                                                   | Write it once feat/npm-ux-redesign merges, then drop the allowlist entry.           |
| G2  | ENG-86         | `packages/ui/src/primitives/collapsible.tsx`                                                                                                                     | Height transition; Base UI measures the panel height. Allowlisted under rule E.                                                    | Animate `grid-template-rows` 0fr→1fr once an intent settles the Base UI interplay.  |
| G3  | ENG-86         | `packages/ui/src/primitives/progress.tsx`, `patterns/topbar-nav.tsx` (hover pill)                                                                                | Width transitions; Base UI writes the indicator width, and scaleX would stretch the pill's rounded ends. Allowlisted under rule E. | `scaleX()` on an inner fill for progress; a clip-path or two-part pill for the nav. |
| G5  | ENG-83         | Fixed: 30 files in `packages/ui/src` now use `motionDuration()` or `duration-(--duration-*)`; rule F in `scripts/check-engagement.mjs` fails on any raw duration | Remaining: `effects/grid-field.tsx` and `effects/thread-lines.tsx` drift for 4–11 s, which no token covers (allowlisted).          | Add an ambient duration token, then drop the two allowlist entries.                 |
| G6  | ENG-2          | `packages/ui`, `apps/*`                                                                                                                                          | `data-cta` used 0 times; no page marks its primary action.                                                                         | `data-cta="primary"` on the one primary action per page; check one per page.        |
| G7  | ENG-8          | `apps/landing`, `apps/registry`, `apps/storybook`                                                                                                                | Activation events declared, not emitted.                                                                                           | Emit through a zero-dependency hook once an intent picks a sink.                    |
| G8  | ENG-39, ENG-42 | `apps/npm` at c3acbb6b                                                                                                                                           | No share or copy-link of a comparison, no state in the URL (`searchParams` unused), no tracked activation.                         | After the redesign merges: comparison in the URL, copy-link CTA.                    |
| G9  | ENG-12         | `apps/npm` at c3acbb6b                                                                                                                                           | No empty, loading or no-results state found by name.                                                                               | Empty and skeleton states from the kit.                                             |

## Complies (evidence)

- ENG-75: every JS-motion file reads the setting (`toc`, `reading-strand`, `starfield`,
  `count-up`, `decode-text`, `charts/use-tween.ts:28`).
- ENG-74: `effects/count-up.tsx` renders the final value for screen readers (lines 16, 23, 165, 168) with tabular numerals.
- ENG-81: 75 primitives; 165 story files carry a `play:` interaction test.

## Fixed

- **G4** (ENG-89, ENG-78): `--animate-strand-loop` runs 2.5 passes (4 s) and rests woven; it was `infinite`. Locked by check-engagement rule D (no `infinite` CSS animation in `packages/ui/styles` or `apps/*`) and by `motion-contract-lock`'s "ends every loop within 5 s". Rule D exited 1 on the unfixed `motion.css:63`. PR: `feat/ui-strand-loop-stops`.
- **G2/G3, part** (ENG-86): the `toc` read line and marker, the `check-in` bars and the `team-board` bars scale (`scaleY`, `scaleX`) instead of animating height or width. Locked by check-engagement rule E (no transition of width, height, top, left, right or bottom in `packages/ui/src` or `apps/*/src`, keyed by file). Rule E exited 1 on the six unfixed files; three library-owned sites are allowlisted. PR: `feat/ui-layout-free-motion`.
