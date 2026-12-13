# Quality audit: each component against the best

_Started 2026-11-24. Kept current by the PR that closes each row._

[landscape.md](landscape.md) asks what Interlace lacks. This page asks how well what it has
behaves, measured against the care shown by shadcn/ui, Radix, Base UI, Linear, Vercel, Stripe and
Apple. They set the bar for behaviour; nothing here copies a look, an asset or an API.

Each row is one gap, found by reading the source. A row is closed by a PR that fixes it for every
component at once and, where a computer can check it, adds a lock so it stays fixed.

## The dimensions

| Dimension | The bar |
| --- | --- |
| Right-to-left | Every side is logical (`ps-*`, `border-s`, `start-*`). Arrows and chevrons that mean "next" mirror. Keyboard arrows follow the reading direction. |
| Keyboard | Every action reachable without a pointer, in the order a reader expects, with the keys the WAI-ARIA pattern names. |
| Focus | One ring everywhere: the `--ring` colour at full strength, outside the control, never over text, 3:1 against what it sits on. |
| Text size | At 150% text on a 320px phone nothing clips, overlaps or scrolls sideways. |
| Dark and more contrast | Every token pair holds AA in both schemes; `prefers-contrast: more` reaches AAA on text. |
| Motion | Every duration and easing is a token a brand can retune; nothing moves under reduced motion. |
| Forced colours | In Windows Contrast themes every focused control still shows where focus is, in a system colour. |
| Responsive | Collections answer to their container; chrome answers to the viewport. |
| Touch target | Every icon-only control is at least 24px (SC 2.5.8); the way out of an overlay is 44px. |
| Language | Every word a component says, aloud or on screen, is a prop with an English default, so a page in any language can translate it. |

## Open and closed

| # | Dimension | Gap | Where | Status |
| --- | --- | --- | --- | --- |
| 1 | Right-to-left | Physical sides (`pl-8`, `border-l-4`, `right-2`, `ml-auto`) put check marks, accent bars, quote rules, close buttons and toasts on the wrong edge in Hebrew and Arabic | 28 files: menus, select, combobox, callout, prose, toast, dialog and sheet close buttons, number field, pagination, templates | Closed: logical sides, plus `inline-direction-logical-lock` |
| 2 | Right-to-left | "Next" arrows and chevrons pointed the wrong way, the switch thumb slid out of its track, toasts entered from the wrong edge | pagination, breadcrumb, prev-next post, submenu trigger, switch, toast | Closed with row 1 |
| 3 | Right-to-left, keyboard | No direction provider, so Base UI's sliders, tabs, toolbars, radio groups and submenus keep left-to-right arrow keys in an RTL page | every Base UI composite | Closed: `DirectionProvider` sets `dir` and Base UI's direction from one prop; Storybook's RTL decorator uses it |
| 4 | Motion | Hard-coded durations and easings (`duration-150`, `duration-[180ms]`, `ease-out`) that a brand cannot retune | toast, select, combobox, command palette, progress, flip card, guess reveal, social sign-in, focus grid, article card | Closed: tokens everywhere, plus `motion-token-lock` |
| 5 | Focus | Four ring recipes (`ring-ring/50`, `ring-ring/60`, `ring-2` with offset, `outline-2`), two of them at partial strength that may fall under 3:1 | inputs, tabs, accordion, dialog close, buttons | Closed: one 2px full-strength ring with a 2px gap, plus `focus-ring-strength-lock` |
| 6 | Right-to-left | Sheet and drawer only open from a physical edge; no `start` or `end` side that follows the page | sheet, drawer | Closed: `start` and `end` resolve from `DirectionProvider`, pinned by `logical-edge.test` |
| 7 | Text size | At 150% text on a 390px phone, fixed rem widths (`w-80`, `max-w-80`, `w-11` boxes, `px-10`) grew past the screen and the page scrolled sideways | hover card, OTP field, scorecard row, dashboard and scorecard templates, Storybook's centered stage | Closed: widths cap at the space available; 14 entries left `a11y-known.json`. Stat strip and charts remain, with the data components work |
| 8 | Keyboard | The focus grid's link showed no change of its own when focused (the ring sits on the card), the scroller's viewport grew to its track on a phone, and starter install commands scrolled in a region no key could reach | focus grid, scroller, starter stories | Closed: the link underlines on focus, the viewport stretches to its row, install commands wrap; 7 more entries left `a11y-known.json` |
| 9 | Dark and more contrast | The AAA promise of `prefers-contrast: more` was measured by axe in light only; the dark scheme with more contrast had token math but no rendered check, and Storybook's late `.dark` class let a check catch colours mid-change | the axe matrix, every component | Closed: a `contrast-more-dark` axe mode (no screenshots; its layout is `contrast-more`'s), and the stage waits for the scheme before measuring. All 220 stories pass |
| 10 | Motion | Animations started from script (`el.animate`) typed their curves by hand, so a brand that retuned `--ease-enter` or `--ease-move` changed every class but not the calendar's month slide, a game's reveal or a celebration; two components each kept a private copy of the token reader | 25 components across primitives, patterns, games and effects | Closed: a `motion-token` lib item reads `--ease-*` and `--duration-*` from the element that moves, plus `motion-script-token-lock`. Charts remain, with the data components work |
| 11 | Responsive | Four collections picked their columns from the window: in a 300px column on a wide screen the previous and next links sat as two 138px cards, and two skeletons used other breakpoints than the blocks they stand in for, so the page reflowed when content arrived | prev/next post, guess reveal, recall card, stat strip and prev/next skeletons | Closed: container queries or intrinsic tracks, plus `viewport-track-lock`. Footer and hero are page chrome and stay on the viewport; the network graph stays with the data components work |
| 12 | Forced colours | Focus rings are box-shadows, and forced colours mode drops box-shadows. Controls also set `outline-none`, which Tailwind v4 made `outline-style: none` in every mode (v3's meaning moved to `outline-hidden`), so a keyboard user in a Contrast theme saw no focus at all | 52 files: buttons, inputs, select, combobox, tabs, switch, slider, menus, toasts, charts, room games | Closed: `focus-visible:outline-hidden`, a 2px system-colour outline on keyboard focus in forced colours only, plus `forced-colors-focus-lock` |
| 13 | Text size | Three labels set their size in px (`text-[10px]`, `text-[11px]`), so they stayed small when a reader raised the browser's text size while everything around them grew (WCAG 1.4.4) | timeline map ticks and lanes, strand field labels | Closed: the same sizes in rem, plus `relative-font-size-lock` over components and stylesheets. Share images keep px: they render to a fixed-size picture |
| 14 | Keyboard | Linked cards answered a pointer but not a keyboard: hovering an article card turned its title primary, zoomed the cover and showed the external-link mark, and hovering a recap link underlined it, while tabbing to the same card showed only the ring | article card (stack and hero), recap | Closed: each `group-hover:` response has a `group-focus-visible:` twin, plus `hover-focus-twin-lock` |
| 15 | Touch target | The X in the corner of a dialog or a sheet was its 16px icon and nothing more, under the 24px floor of WCAG 2.2 SC 2.5.8, so a thumb that missed it closed nothing and tapped the page behind. The drawer's X was already 44px | dialog, sheet | Closed: both are 44px boxes like the drawer's, headers keep titles clear of them, plus `close-target-lock` (every icon-only close is 24px or more, 44px in a corner) |
| 16 | Language | The corner X of a dialog, sheet and drawer told a screen reader "Close", the combobox X "Clear", the pagination gap "More pages" and the section index "Section 2:", in hidden text with no prop in front of it; pagination's "Previous" and "Next" were fixed too. A Hebrew or Arabic page translated everything it wrote and its overlays still spoke English | dialog, sheet, drawer, toast, combobox, pagination, breadcrumb, section index | Closed: `closeLabel`, `label` and `spokenIndex` props with the English defaults, plus `spoken-label-lock` over primitives. The topbar's "(opens in a new tab)", charts and template loading labels remain |
| 17 | Language | The topbar told a screen reader "(opens in a new tab)" after every external link and named its navigation "Primary" in three places, the menu's through a prop the topbar never passed on. Row 16 missed it because its lock read primitives only | topbar | Closed: `navLabel` and `newTabLabel` props with the English defaults; `spoken-label-lock` now reads patterns too. Charts and template loading labels remain |
| 18 | Language | MetricTable wrote "Metric" and "Change" over its columns and told a screen reader "Trend", "No data" in every empty cell and how to select a row, all as literal text. Row 17's lock read primitives and patterns only, so charts, games, effects, blocks and templates were never checked | metric-table | Closed: a `labels` prop with English defaults; `spoken-label-lock` now reads every folder under `packages/ui/src`. Template loading labels (literal `aria-label`) remain |
| 19 | Language | Words in attributes had no lock: the docs, dashboard and settings templates named their sidebars "Section navigation", "Table of contents", "Primary navigation" and "Settings sections", the timeline map called each lane "… items", article cards titled their chips "Views" and "Reading time", and the newsletter field said "Email" with an `interlace.tools` placeholder. The template loading labels row 18 listed were already overridable: the root spreads the consumer's props after them | docs-page, dashboard and settings templates, timeline map, article card, newsletter form | Closed: `sidebarLabel`, `tocLabel`, `navLabel`, `laneLabel`, `metaLabels`, `emailLabel` and `emailPlaceholder`, English by default; `spoken-label-lock` now fails a literal `aria-label`, `title`, `placeholder` or `alt` that no props spread follows. DataTable's selection names and sort sentences remain, row 20 |
| 20 | Language | DataTable names its checkboxes "Select all N rows on this page" and "Select …", states its order as "Sorted by …, ascending" and "Default order: …", labels sort buttons "Sort by …" and "Remove sorting from …", and shows "No results." when empty, all in English with no prop | data table | Closed: a `labels` prop with English defaults covers those, the selection count, Clear selection, Retry, the loading name and the pager's words; sentences with a value are functions so word order stays the translator's. `spoken-label-lock` has no known attributes left |

## Out of scope here

Charts and the timeline map plot along an axis that runs left to right in every script; their
direction belongs to the data components work, not this audit. Screenshot and accessibility test
coverage for every component is its own track.
