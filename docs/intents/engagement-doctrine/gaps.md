# Gaps — packages/ui and apps/npm scored against ENGAGEMENT_PHILOSOPHY

Scored 2026-12-06 on `origin/main` 96a986ef (`packages/ui`) and c3acbb6b (`apps/npm` redesign).
Each gap names a rule and a place. Fixed gaps move to the bottom with the PR that fixed them.

## Open

| Gap | Rule           | Where                                             | Finding                                                                                                    | Fix                                                                                                                                                        |
| --- | -------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | ENG-2, ENG-8   | `apps/npm/ENGAGEMENT.md`                          | Missing; allowlisted while the redesign session owns `apps/npm`.                                           | Write it once feat/npm-ux-redesign merges, then drop the allowlist entry.                                                                                  |
| G2  | ENG-86         | `packages/ui/src/primitives/collapsible.tsx`      | Height transition; Base UI measures the panel height. Allowlisted under rule E.                            | Animate `grid-template-rows` 0fr→1fr once an intent settles the Base UI interplay.                                                                         |
| G3  | ENG-86         | `patterns/topbar-nav.tsx` (panel positioner)      | Base UI's `NavigationMenu.Positioner` writes `top`/`left` inline. Allowlisted under rule E.                | Position by transform once Base UI offers it. (Closed 2026-12-07: Progress slides by `translateX`; the hover pill clips with `clip-path: inset(… round)`.) |
| G6  | ENG-2          | `apps/storybook`                                  | Its primary CTA is Storybook's own Docs tab, outside `apps/storybook/src`.                                 | Mark it once a docs page links the install command; allowlisted as `apps/storybook [G]`.                                                                   |
| G7  | ENG-8          | `apps/landing`, `apps/registry`, `apps/storybook` | Activation events declared, not emitted.                                                                   | Emit through a zero-dependency hook once an intent picks a sink.                                                                                           |
| G8  | ENG-39, ENG-42 | `apps/npm` at c3acbb6b                            | No share or copy-link of a comparison, no state in the URL (`searchParams` unused), no tracked activation. | After the redesign merges: comparison in the URL, copy-link CTA.                                                                                           |
| G9  | ENG-12         | `apps/npm` at c3acbb6b                            | No empty, loading or no-results state found by name.                                                       | Empty and skeleton states from the kit.                                                                                                                    |

## Complies (evidence)

- ENG-75: every JS-motion file reads the setting (`toc`, `reading-strand`, `starfield`,
  `count-up`, `decode-text`, `charts/use-tween.ts:28`).
- ENG-74: `effects/count-up.tsx` renders the final value for screen readers (lines 16, 23, 165, 168) with tabular numerals.
- ENG-81: 75 primitives; 165 story files carry a `play:` interaction test.

## Fixed

- **ENG-85**: a menu, dialog, popover, sheet, tooltip or accordion opened or closed from the keyboard skips its enter and exit animation. One rule in `packages/ui/styles/page/preflight.css`: `:root:has(:focus-visible) :is([data-open], [data-closed]) { animation: none }`, keyed on the browser's own keyboard-modality signal, no JS. Locked by check-engagement rule K (a component animating on `data-open`/`data-closed` needs that clamp); rule K exited 1 before the clamp. Selection and in-popup navigation are not animated today; they stay with review. PR: `feat/eng-85-keyboard-open`.
- **ENG-84**: hover and press feedback runs on `--duration-base` (150 ms). `article-card` border and image zoom (250/400 ms) and `underline-link` (400 ms) were slower. Locked by check-engagement rule J (a medium, slow or ambient duration within two lines of a `hover:` or `active:` variant in `packages/ui/src`); rule J exited 1 on the unfixed files. Toggles stay with review. PR: `feat/eng-84-fast-feedback`.
- **G5** (ENG-83): every file in `packages/ui/src` takes its duration from the motion tokens; ambient drift reads `--duration-ambient`. Locked by rule F, no allowlist entries.
- **G6, part** (ENG-2): registry marks the install command and landing the ecosystem grid with `data-cta="primary"`. Locked by rule G: an app with an ENGAGEMENT.md marks at least one, no file marks two.
- **G4** (ENG-89, ENG-78): `--animate-strand-loop` runs 2.5 passes (4 s) and rests woven; it was `infinite`. Locked by check-engagement rule D (no `infinite` CSS animation in `packages/ui/styles` or `apps/*`) and by `motion-contract-lock`'s "ends every loop within 5 s". Rule D exited 1 on the unfixed `motion.css:63`. PR: `feat/ui-strand-loop-stops`.
- **G2/G3, part** (ENG-86): the `toc` read line and marker, the `check-in` bars and the `team-board` bars scale (`scaleY`, `scaleX`) instead of animating height or width. Locked by check-engagement rule E (no transition of width, height, top, left, right or bottom in `packages/ui/src` or `apps/*/src`, keyed by file). Rule E exited 1 on the six unfixed files; three library-owned sites are allowlisted. PR: `feat/ui-layout-free-motion`.
