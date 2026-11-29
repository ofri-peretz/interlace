# Intent — an app built on Interlace can prove every one of its pages keeps Interlace's promises, in the browser, with a page list and one config

**Status:** review · written 2026-11-27 from a read of the WhyLikeDIs site's browser checks
(`whylikedis` `origin/main` 8577271, `apps/site/e2e/`). A human accepts at Design→Build; for this one the
owner waived that gate for specs built the same day. Lives at `docs/intents/page-checks/intent.md` with
`spec.md` beside it. The package name was settled in the build (spec, Build notes); this file says "the kit".

## What is wanted

A Playwright kit, `@interlace/e2e` (working name), that an app points at its built site and a list
of pages, and that then checks, for every page in every reading condition, the things Interlace's
own philosophies promise a reader:

1. **Conditions.** One table of how real readers arrive: light, dark, phone, tablet, 200% zoom,
   400% zoom (WCAG 1.4.10 reflow at 320 CSS px), the kit's own text-size step at 150%, the opt-in
   high-contrast setting, reduced motion, motion on. The app saves the reader's choices into
   storage before the first script runs; the kit does it the same way for every page.
2. **Page checks.** Per page and condition: one `h1`, a title, one `main` landmark, a skip link that
   reaches it; axe at WCAG 2.2 AA (AAA contrast under the high-contrast setting); no sideways
   scroll; every Hebrew, Arabic or other right-to-left run carries its `lang` and reads right to
   left; nothing paints over the sticky header while scrolling; every `Reveal` that arrives on
   scroll has arrived.
3. **First paint.** A ready page stays the same picture (several full-page frames, a moment
   apart, on a throttled CPU, all alike); the layout shift is under a threshold; the largest
   content on a named page is not faded in or still animating at first paint.
4. **Guards on every test.** No request to a host the app should not talk to; no console error or
   page error unless the test says which one it expects.
5. **Coverage that cannot go stale.** Every page route under the app's routes directory must be in
   the page list, or a test fails and names the route. A failure the team knows about is listed in
   one file and is expected to fail; once it passes, the listing itself fails.
6. **Refuse the wrong build.** The checks run against a build stamped with the environment the
   checks need; a plain `build` in a git hook that replaces it is refused with the command to
   run, instead of the suite testing a site that is not the one under test.

Neutral, per the registry's rules: no product's name, copy or colours. The app supplies pages,
the storage keys of its reading controls, and any selectors that differ.

## Why now

- The WhyLikeDIs site wrote all of this locally: about 30 KB across `conditions.ts`, `pages.ts`,
  `pages.spec.ts`, `settles.spec.ts`, `perf.spec.ts`, the guard half of `fixtures.ts`,
  `require-build.mjs`, `global-setup.ts` and `build-stamp.spec.ts`, plus `known.json`. Every part
  except the page list is generic. A second app starting from zero would write it again.
- Interlace tells people what to expect (reflow at 320, text at 150%, high contrast, reduced
  motion, first paint without a fade) but ships no way to ask an app "did you keep it?". The
  storybook visual job checks Interlace's own stories in six conditions; no consumer can do the
  same to their pages. Principle 4: measured, or it is a slogan.
- The check that found a real defect is in this set. The daily question's entry fade held the
  largest paint on `/daily/` back by 150 ms and put mobile LCP at 5.0 s against 1.05 s on every
  other page (whylikedis #106). A kit check, "nothing in the largest content is faded in or
  animating at first paint", would have caught it in the app that vendored the component, and the
  Interlace fix (`DailyPuzzle` now gates its entry fade behind a mounted flag) would have a
  consumer-side proof.
- Principle 5, every caller first-class: this is the check that serves the screen reader (axe,
  landmarks, language marks) and the phone (reflow, zoom) on pages, not on stories.

## Constraints

- **No dependencies, only peers.** `@playwright/test` and `@axe-core/playwright` are peer
  dependencies; nothing else. Node natives for the filesystem and the build stamp.
- **A check is a name.** Each check has a stable id (`axe`, `reflow`, `header-on-top`, ...). The
  known-failures file, the report and an agent all use that id. `--json` output lists every
  result by `check page condition`.
- **A failing check says what to do.** Every message names the page, the condition, the measured
  value and the smallest fix, not "expected [] to equal []".
- **The suite proves itself.** Each check is shown failing on a hand-built broken page (a fixture
  site of static HTML served by the kit's own tests) before it is trusted on a real one.
- **Every caller is served.** A person reads Playwright's list reporter; an agent reads
  `check --json` and one `fix:` line per failure; CI reads exit codes and GitHub annotations.
- **No pixels in the default run.** Pixel comparison is a separate, opt-in project that the app
  pins to one machine image, as the WhyLikeDIs site does. The default run is deterministic
  anywhere.
- **The kit never opens the network.** Every host but the app's own is aborted and recorded.

## Decisions already taken (the spec carries the reasoning)

| Decision | Why |
| --- | --- |
| A package of its own, `packages/e2e`, not a registry item | The registry copies files into an app and they are then the app's; a test kit must stay upgradable and its checks must not fork. It is installed and imported. |
| The conditions table is the single source for the kit and the storybook visual job | Two tables drift. The kit exports the table; the build agent checks the storybook job can import it (spec §9). |
| `test.fail` for known failures, in one JSON file | A listed failure that now passes turns the suite red, so the list only shrinks. The WhyLikeDIs site ran this as `known.json` with an empty list. |
| Page list is explicit data, plus a route-coverage lock | A crawler checks what it can find; an explicit list with a lock checks what the team said exists and fails when a page is added without a decision. |
| Reduced motion is the default, motion-on checks opt in | Determinism: every transition completes at once. The few checks that need motion turn it back on themselves. |
| No retries | A retry hides a flaky check; the suite sets `retries: 0` and the kit's own selftest fails a config that raises it. |

## Left out

- Mutation of the checks themselves (the mutation lane in `mutation-testing-room-logic` covers
  pure models; this kit's proof is the broken-fixture site).
- Bundle-size budgets (`check-budget.mjs` in the site, `budget.mjs` in the mobile app): same
  shape, a good second entry in the same package, but a separate intent when asked for twice.
- A fake back end for a vendor (the site's Supabase and PostHog fakes, `FakeRealtime`). The kit
  gives the hooks (`route`, `strayRequests`); the app writes its own fakes.
- Visual diffing, native (Detox, Maestro) and anything that is not a built web page.
- A crawler that discovers pages.

## Success criteria

- WhyLikeDIs deletes the local copies and its suite is green on the kit, with the same pages and
  the same six conditions, in under 1.2 times the old wall time (measured, recorded with the
  command and the date; "recorded when measured" until then).
- Each check has a broken fixture that turns it red, listed in the kit's README with the command.
- One more app (Interlace's own landing, `apps/landing/e2e/a11y.spec.ts` is a one-check start)
  adopts it within two releases. Not adopted: write an intent saying why.
