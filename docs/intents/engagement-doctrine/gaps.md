# Gaps — packages/ui and apps/npm scored against ENGAGEMENT_PHILOSOPHY

Scored 2026-12-06 on `origin/main` 96a986ef (`packages/ui`) and c3acbb6b (`apps/npm` redesign).
Each gap names a rule and a place. Fixed gaps move to the bottom with the PR that fixed them.

## Open

| Gap | Rule           | Where                                             | Finding                                                                                                    | Fix                                                                                                                                                        |
| --- | -------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | ENG-2, ENG-8   | `apps/npm/ENGAGEMENT.md`                          | Missing; allowlisted while the redesign session owns `apps/npm`.                                           | Write it once feat/npm-ux-redesign merges, then drop the allowlist entry.                                                                                  |
| G3  | ENG-86         | `patterns/topbar-nav.tsx` (panel positioner)      | Base UI's `NavigationMenu.Positioner` writes `top`/`left` inline. Allowlisted under rule E.                | Position by transform once Base UI offers it. (Closed 2026-12-07: Progress slides by `translateX`; the hover pill clips with `clip-path: inset(… round)`.) |
| G7  | ENG-8          | `apps/landing`, `apps/registry`, `apps/storybook` | Activation events declared, not emitted.                                                                   | Emit through a zero-dependency hook once an intent picks a sink.                                                                                           |
| G8  | ENG-39, ENG-42 | `apps/npm` at c3acbb6b                            | No share or copy-link of a comparison, no state in the URL (`searchParams` unused), no tracked activation. | After the redesign merges: comparison in the URL, copy-link CTA.                                                                                           |
| G9  | ENG-12         | `apps/npm` at c3acbb6b                            | No empty, loading or no-results state found by name.                                                       | Empty and skeleton states from the kit.                                                                                                                    |
| G11 | ENG-28         | `apps/npm` at c3acbb6b                            | Filters are not chips mirrored in the URL, and there is no "clear all".                                    | After the redesign merges: filter chips from the URL, one "clear all".                                                                                     |

## Complies (evidence)

- ENG-75: every JS-motion file reads the setting (`toc`, `reading-strand`, `starfield`,
  `count-up`, `decode-text`, `charts/use-tween.ts:28`).
- ENG-74: `effects/count-up.tsx` renders the final value for screen readers (lines 16, 23, 165, 168) with tabular numerals.
- ENG-21: no error, alert, advisory, deprecation, billing or not-found file in `packages/ui/src`
  imports a delight effect or carries playful copy; rule R guards it (2026-12-08).
- ENG-81: 75 primitives; 165 story files carry a `play:` interaction test.

## Fixed

- **G19 / ENG-81, Every interactive component tests its primary path.** `DotVote`, `Prediction`,
  `PinDrop`, `NoteBoard`, `Banner`, `ShareButtons`, `CodeBlock` and `Scroller` took clicks or keys
  that no Storybook `play()` exercised. Each now has one: vote and send, lock in, nudge and place,
  add a note, dismiss, copy, pause. Check AD fails a `packages/ui/src` component with a click, key
  or pointer handler (comments ignored) whose story file has no `play()`; it failed on those eight.

- **G18 / ENG-12, Every data state has a story.** `RadialWeave`, `Sparkline`, `Distribution` and
  `Combobox` render an empty state that no story showed, so nobody reviewed it. Each now has an
  `Empty` story. Check AC fails any `packages/ui/src` component with a `loading` prop and an
  `-empty` slot whose story file lacks a Loading or Empty story, or an Error/FetchFailed story when
  it takes `error`; it failed on those four files.

- **G17 / ENG-84, A hover color fades, it does not snap.** Nine files changed a background, text or
  border color on `hover:` with no color transition, so the hover blinked on. Each now transitions
  color on `--duration-fast`. Check AA fails any `packages/ui/src` element whose classes paint a
  `hover:` color without a color transition; it failed on those nine files.

- **G16 / ENG-23, A pinned legend entry looks pinned, not hovered.** The legends of `DotPlot`,
  `SeatChart`, `ChoroplethMap` and `ShareChart` showed a pinned entry with `bg-muted` only, the same
  color as hover, so pinning had no non-color feedback. A pinned entry now also underlines its
  label. Check Y fails any `packages/ui/src` class line that paints `aria-pressed:bg-*` without a
  non-color `aria-pressed:` cue; it failed on those four files. Other triggers stay with review.

- **G15 / ENG-74, Animated text keeps one accessible text.** `DecodeText` rewrote its only text
  node with glyph noise for 600 ms, so a screen reader reading mid-decode heard noise. It now
  renders an sr-only final text, an invisible copy that reserves the width, and an aria-hidden
  layer that the decode rewrites, the same structure as `CountUp`. Check X fails any
  `packages/ui/src` file whose frame loop rewrites `textContent` without an sr-only text and an
  aria-hidden layer; it failed on `decode-text.tsx`.

- **G14 / ENG-30, One word confirms a copy.** The library said "Copied!" (share buttons, code
  block), "Copied." (game share card) and "Copied to clipboard" (code block's label). Every copy
  confirmation now says "Copied". Check W fails any string in `packages/ui/src` or `apps/*/src`
  that starts with "Copied" and says more; it failed on those three files. The "one primary per
  region" half of ENG-30 stays with review.

- **G13 / ENG-29, Destructive buttons ask first, and a test says so.** `SignInMethods` already
  turns "Disconnect" into "Yes, disconnect" / "Cancel" before it calls `onDisconnect`. Nothing kept
  the next destructive control honest. Check V fails any `packages/ui` component that renders a
  `variant="destructive"` button unless an ENG-29 test imports it. It failed on `SignInMethods`
  until its confirm test named ENG-29. Review still reads what the test asserts.

- **G12 / ENG-13, Combobox no-results waits for the load.** `ComboboxCompose` showed "No results
  found." while an async caller's items were still empty. It now takes `loading`: a polite status
  says "Loading…", the input is `aria-busy`, and the empty text is held back. Check U fails any
  component with an `emptyMessage` prop and no `loading` prop.

- **G10 / ENG-76, Reaction floats get a named token.** A float is decoration that trails
  in-band feedback (the 250 ms pulse and the tally carry the information); it is `aria-hidden` and
  skipped under reduced motion. It now reads `--duration-trail` (1600 ms) instead of stretching
  `'slow' * 4`, and the rule Q allowlist entry is gone. Rule Q also fails a file that plays a trail
  without reading `useReducedMotion`; with the entry removed, Q exited 1 on the unfixed file.

- **ENG-17, No-results echoes the query (ComboboxCompose).** The default empty state said
  "No results found." whatever was typed. It now reads `No results for "<query>".`, and
  `emptyMessage` also takes a `(query) => ReactNode` function. Rule T fails a fixed-string
  default. Still open under ENG-17: suggesting alternatives and the 1 s search timing, so the
  row's Check stays planned. PR `feat/eng-tick-1208`.
- **ENG-28, Sort state is stated (the `packages/ui` half).** `DataTable` already marked the
  sorted header with `aria-sort` and an arrow that changes shape, but nothing said the order
  outright, and an unsorted table never said what its default was. The caption now ends with
  "Sorted by Downloads, descending", or "Default order: newest first" when the caller passes
  `naturalOrder`; with neither it says nothing rather than guess. Rule S fails a file that sets
  `aria-sort` without a `sort-state` slot; it exited 1 on the unfixed `data-table.tsx`. Filter
  chips and "clear all" are `apps/npm`'s half, open as G11. PR `feat/eng-28-sort-state`.
- **ENG-76, Durations in the band.** Three one-shot entrances (`thread-steps` strand,
  `answer-pad` chip, `celebrate` ray) ran `'slow' * 1.5`, 600 ms, past the 100-500 ms band while
  still reading a token. Each now runs `'slow'`. Rule Q fails a non-ambient `motionDuration()`
  multiplied above 1 and any fast/base/medium/slow token outside 100-500 ms; it exited 1 on the
  four unfixed files. `reactions` stays allowlisted as G10. Enter-longer-than-exit stays review.
- **ENG-77, Easing only from tokens.** Fourteen files typed their own curve: three charts held a
  private `cubic-bezier`, four ambient loops and four one-shot fades passed `'ease-in-out'` or
  `'ease-out'` to Web Animations, and four used Tailwind's `ease-out` class. Each now reads
  `motionEase()` or the `ease-enter` class, so a brand that retunes `--ease-enter` retunes them
  too. Rule P exited 1 on the fourteen unfixed files; `motion-script-token-lock`'s two
  allowlists are now empty.
- **ENG-83, Raw durations in CSS strings.** `view-transition` wrote 180ms/300ms into its page
  transition CSS, which rule F missed. It now uses `var(--duration-base)` and `var(--duration-medium)`,
  and rule F also catches a raw time in an `animation:`/`transition:` shorthand or `*-duration:`.
- **ENG-18, Retry on a failed chart.** Five charts (distribution, metric-table, network-graph,
  radial-weave, time-series) rendered an error panel with no way out; each now takes `onRetry`
  and shows a Retry button, as `DataTable` already did. Rule O in `scripts/check-engagement.mjs`
  exited 1 on the five unfixed files. Sparkline's inline glyph is exempt: its table carries the
  retry. Bare-code copy and "suggest a fix" stay review. PR `feat/eng-18-chart-retry`.

- **ENG-16, pressed state**: every raw `<button>` in `packages/ui/src` shows it was pressed
  (`motion-safe:active:scale-[0.97]`, the same press `buttonVariants` gives): 25 buttons in 21
  files, among them chart legends, game handles and pins, the code-block copy button, the banner
  dismiss and the reading-settings steppers. Locked by check-engagement rule N (a `<button` whose
  tag, or a same-file constant it names, has no `active:` style fails); rule N exited 1 on the 21
  unfixed files. Loading and disabled states under a throttled network stay with review.
  `xy-chart.tsx` is out of scope while the npm redesign owns it. PR: `feat/eng-16-press-feedback`.
- **G6** (ENG-2): Storybook's Welcome page renders `InstallCta` (`apps/storybook/src/install-cta.tsx`),
  one `data-cta="primary"` link to the registry. Rule G exits 1 with the component removed and the
  allowlist entry dropped. PR: `feat/eng-g6-storybook-cta`.

- **G2** (ENG-86): `Collapsible`'s panel no longer transitions `height` against Base UI's measured `--collapsible-panel-height`. It is a one-row grid whose track runs `0fr`→`1fr` (`--duration-medium`, `ease-move`), and an inner `collapsible-panel-inner` node (`min-h-0`, `overflow-hidden`) clips the content. A disclosure must push its siblings down, which `transform` cannot do; the grid track is the one layout transition the doctrine accepts here, since it needs no JS measurement. Rule E dropped its allowlist entry; restoring the unfixed file exits 1. PR: `feat/eng-86-collapsible-grid`.
- **ENG-91**: every primitive that animates on `data-open`/`data-closed` (accordion, alert-dialog, context-menu, dialog, dropdown-menu, popover, sheet, tooltip) has a play step that opens it and closes it while the enter animation is still running, then asserts it ends closed and stays closed past the longest exit. Runs in both Storybook passes (motion on, and `SB_REDUCED_MOTION`). Locked by check-engagement rule M (a popup primitive whose primitives story names no `ENG-91` fails); rule M exited 1 with the Popover step removed. What the step asserts stays with review. PR: `feat/eng-91-interruptible`.
- **ENG-88**: every Storybook story with a `play()` runs a second time under `prefers-reduced-motion: reduce` (`SB_REDUCED_MOTION=1`, `--includeTags play-fn`): the same assertions must reach the same end state with motion off. The pass emulates the media query in `apps/storybook/.storybook/test-runner.ts` and skips the axe sweep the main pass already ran. Locked by check-engagement rule L (a test-runner without that mode, or a ci.yml without that pass, fails); rule L exited 1 before the change. The first local run caught DrawOn, Reveal, Marker and SplitText never setting their end-state attribute under reduce (13 play tests); they now set it on the no-motion path. PR: `feat/eng-88-reduced-end-state`.
- **ENG-85**: a menu, dialog, popover, sheet, tooltip or accordion opened or closed from the keyboard skips its enter and exit animation. One rule in `packages/ui/styles/page/preflight.css`: `:root:has(:focus-visible) :is([data-open], [data-closed]) { animation: none }`, keyed on the browser's own keyboard-modality signal, no JS. Locked by check-engagement rule K (a component animating on `data-open`/`data-closed` needs that clamp); rule K exited 1 before the clamp. Selection and in-popup navigation are not animated today; they stay with review. PR: `feat/eng-85-keyboard-open`.
- **ENG-84**: hover and press feedback runs on `--duration-base` (150 ms). `article-card` border and image zoom (250/400 ms) and `underline-link` (400 ms) were slower. Locked by check-engagement rule J (a medium, slow or ambient duration within two lines of a `hover:` or `active:` variant in `packages/ui/src`); rule J exited 1 on the unfixed files. Toggles stay with review. PR: `feat/eng-84-fast-feedback`.
- **G5** (ENG-83): every file in `packages/ui/src` takes its duration from the motion tokens; ambient drift reads `--duration-ambient`. Locked by rule F, no allowlist entries.
- **G6, part** (ENG-2): registry marks the install command and landing the ecosystem grid with `data-cta="primary"`. Locked by rule G: an app with an ENGAGEMENT.md marks at least one, no file marks two.
- **G4** (ENG-89, ENG-78): `--animate-strand-loop` runs 2.5 passes (4 s) and rests woven; it was `infinite`. Locked by check-engagement rule D (no `infinite` CSS animation in `packages/ui/styles` or `apps/*`) and by `motion-contract-lock`'s "ends every loop within 5 s". Rule D exited 1 on the unfixed `motion.css:63`. PR: `feat/ui-strand-loop-stops`.
- **G2/G3, part** (ENG-86): the `toc` read line and marker, the `check-in` bars and the `team-board` bars scale (`scaleY`, `scaleX`) instead of animating height or width. Locked by check-engagement rule E (no transition of width, height, top, left, right or bottom in `packages/ui/src` or `apps/*/src`, keyed by file). Rule E exited 1 on the six unfixed files; three library-owned sites are allowlisted. PR: `feat/ui-layout-free-motion`.
