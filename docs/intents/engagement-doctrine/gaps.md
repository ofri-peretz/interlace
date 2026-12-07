# Gaps — packages/ui and apps/npm scored against ENGAGEMENT_PHILOSOPHY

Scored 2026-12-06 on `origin/main` 96a986ef (`packages/ui`) and c3acbb6b (`apps/npm` redesign).
Each gap names a rule and a place. Fixed gaps move to the bottom with the PR that fixed them.

## Open

| Gap | Rule           | Where                                                                                                                                      | Finding                                                                                                    | Fix                                                                          |
| --- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| G1  | ENG-2, ENG-8   | `apps/npm/ENGAGEMENT.md`                                                                                                                   | Missing; allowlisted while the redesign session owns `apps/npm`.                                           | Write it once feat/npm-ux-redesign merges, then drop the allowlist entry.    |
| G2  | ENG-86         | `packages/ui/src/primitives/collapsible.tsx:119`, `primitives/toc.tsx:400`, `games/check-in.tsx:197`                                       | Height transitions animate layout.                                                                         | Animate `grid-template-rows` 0fr→1fr or transform/opacity.                   |
| G3  | ENG-86         | `packages/ui/src/primitives/progress.tsx:174`, `games/team-board.tsx:456`, `patterns/topbar-nav.tsx:208`                                   | Width transitions animate layout.                                                                          | `transform: scaleX()` with `transform-origin: left`.                         |
| G4  | ENG-89, ENG-78 | `packages/ui/styles/structure/motion.css:63`, used at `primitives/thread-mark.tsx:117`                                                     | `--animate-strand-loop` runs `infinite` while drawing.                                                     | Stop after at most 5 s, or loop only while work is pending.                  |
| G5  | ENG-83         | 45 raw `ms` durations; most in `games/pin-drop.tsx`, `effects/celebrate.tsx`, `games/answer-pad.tsx`, `text-wall`, `spectrum`, `room-goal` | Durations bypass the motion tokens.                                                                        | Replace with `--duration-*` tokens; add a check.                             |
| G6  | ENG-2          | `packages/ui`, `apps/*`                                                                                                                    | `data-cta` used 0 times; no page marks its primary action.                                                 | `data-cta="primary"` on the one primary action per page; check one per page. |
| G7  | ENG-8          | `apps/landing`, `apps/registry`, `apps/storybook`                                                                                          | Activation events declared, not emitted.                                                                   | Emit through a zero-dependency hook once an intent picks a sink.             |
| G8  | ENG-39, ENG-42 | `apps/npm` at c3acbb6b                                                                                                                     | No share or copy-link of a comparison, no state in the URL (`searchParams` unused), no tracked activation. | After the redesign merges: comparison in the URL, copy-link CTA.             |
| G9  | ENG-12         | `apps/npm` at c3acbb6b                                                                                                                     | No empty, loading or no-results state found by name.                                                       | Empty and skeleton states from the kit.                                      |

## Complies (evidence)

- ENG-75: every JS-motion file reads the setting (`toc`, `reading-strand`, `starfield`,
  `count-up`, `decode-text`, `charts/use-tween.ts:28`).
- ENG-74: `effects/count-up.tsx` renders the final value for screen readers (lines 16, 23, 165, 168) with tabular numerals.
- ENG-81: 75 primitives; 165 story files carry a `play:` interaction test.

## Fixed

(none yet)
