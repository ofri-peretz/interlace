# Spec: @interlace/e2e (page checks)

Status: draft for acceptance at Design→Build. Intent: [intent.md](./intent.md).
Floor: the 26 rules of `interlace-component` where a rule applies to a package; this is not a
component, so the rules cited are the ones that bind a published package (principles 2, 4, 5, 12).
Read against `whylikedis` `origin/main` 8577271 and `interlace` `origin/main` d51ab18d on 2026-11-27.

## 1. Local code this replaces (whylikedis, `apps/site/`)

| File | Size | Becomes |
| --- | --- | --- |
| `e2e/conditions.ts` (CONDITIONS, `inCondition`, `applyStorage`, `ratchet`) | 2.5 KB | `conditions` export; `known` ratchet |
| `e2e/pages.ts` (`Page` type, `appRoutes`) | 3.4 KB | the `Page` type and `appRoutes`; the page list stays the app's |
| `e2e/pages.spec.ts` (structure, axe + overflow, script marks, header-on-top, reveals) | about 8 KB | the page checks |
| `e2e/settles.spec.ts` (stable frames under CPU throttle, bar does not move) | 4.4 KB | the `settles` check; the bar-does-not-move test stays the app's |
| `e2e/perf.spec.ts` (layout shift, first paint not faded) | 4.5 KB | the `cls` and `first-paint-solid` checks; the Supabase-chunk test stays the app's |
| `e2e/fixtures.ts`, the guard half (clock, stray requests, console errors, `settle`) | about 2 KB of 7.6 KB | `test` and `settle` from the kit; `fakeSupabase`, `USER`, `Backend` stay |
| `e2e/require-build.mjs`, `e2e/global-setup.ts`, `e2e/build-stamp.spec.ts` | 1.8 + 0.5 + 1.5 KB | `buildStamp` |
| `e2e/known.json` | 0.3 KB | the same file, read by the kit |

About 28 KB of generic harness leaves the app. Stays in the app: the page list, `env.mjs`,
`fake-realtime.ts`, the Supabase and PostHog fakes, `journeys.spec.ts`, `states.spec.ts`, every
copy string. `visual.spec.ts` stays as the app's (pixels are opt-in, see the intent).

## 2. Files

| File (in `packages/e2e/`) | What | Environment |
| --- | --- | --- |
| `src/model.ts` | Pure: `Condition`, `PageEntry`, the default table, `scriptRuns(text)` (which run needs which `lang`/`dir`), `frameDiff(frames)`, `coverageGap(routes, pages)`, `ratchetVerdict(known, id, outcome)`, `stampProblem(stamp, expected)`, `fixMessage(result)`. No Playwright import, no `fs`, no clock. | any |
| `src/routes.ts` | `appRoutes(dir, adapter)`: reads a routes directory. Adapters: `nextApp` (`page.tsx`, `not-found.tsx`), `files(pattern)`. The only file that reads the app's tree. | node |
| `src/test.ts` | `test` (Playwright `test` extended with `strayRequests`, `consoleErrors`, `clock`, `known`), `expect`, `settle`. Also the afterEach guards. | node, browser |
| `src/checks/*.ts` | One file per check (§4), each `(ctx) => Promise<Finding[]>` over a Playwright `Page`. Browser code is a string-free function passed to `page.evaluate`. | browser |
| `src/define.ts` | `definePageChecks(config)`: registers the describe blocks and tests. | node |
| `src/build-stamp.ts`, `bin/e2e-require-build.mjs` | Write and verify the stamp; the bin exits 1 with the reason and the fix, 0 otherwise. | node |
| `src/cli.ts`, `bin/interlace-e2e.mjs` | `interlace-e2e routes` (lists uncovered routes), `interlace-e2e conditions --json`. | node |
| `fixtures/site/` | A static fixture site: one passing page and one broken page per check (§5.4). Served by the kit's own tests only. Not published. | test |

Package: `@interlace/e2e`, ESM and CJS. `peerDependencies`: `@playwright/test`, `@axe-core/playwright`.
`dependencies`: none. A changeset (minor) and the `versions:derive` entry are part of the build.

## 3. API

```ts
export interface Condition {
  name: string;                                    // 'light-1440', 'dark-390', ...
  viewport: { width: number; height: number };
  colorScheme?: 'light' | 'dark';
  /** Browser zoom: CSS pixels shrink, device pixels stay. */
  deviceScaleFactor?: number;
  reducedMotion?: 'reduce' | 'no-preference';
  /** The reader's saved choices, written to localStorage before the first script runs. */
  storage?: Record<string, string>;
  /** Extra axe rules for this condition (`color-contrast-enhanced` for high contrast). */
  axeRules?: string[];
}

export interface PageEntry {
  name: string;               // test titles and screenshot names
  path: string;               // '/daily/practice/'
  route: string;              // '/daily/practice', '/answers/[id]', '/_not-found'
  status?: number;            // default 200; 404 for the not-found page
  /** Where the page sends a reader when signed out; the checks assert it. */
  redirectsTo?: RegExp;
  /** Console errors this page is expected to log (the 404 page logs its own 404). */
  expectConsole?: string[];
  /** Pixels (opt-in project). */
  visual?: boolean;
  /** Pages that are skipped by a check, by id, with a reason. */
  skip?: Partial<Record<CheckId, string>>;
}

export type CheckId =
  | 'structure' | 'axe' | 'reflow' | 'script-direction' | 'header-on-top'
  | 'reveals-arrived' | 'settles' | 'cls' | 'first-paint-solid'
  | 'route-coverage' | 'stray-requests' | 'console-errors' | 'build-stamp';

export interface PageChecksConfig {
  pages: readonly PageEntry[];
  /** Default: the six below plus zoom-200 and reflow-320. */
  conditions?: readonly Condition[];
  /** Where the routes live, to prove every one is listed. Omit to skip `route-coverage`. */
  routes?: { dir: string; adapter: 'nextApp' | ((file: string) => string[]) };
  /** Scripts that must carry `lang` and `dir`. Default: Hebrew (`he`, rtl), Arabic (`ar`, rtl). */
  scripts?: readonly { range: RegExp; lang: string; dir: 'rtl' | 'ltr' }[];
  /** Selectors (Interlace's `data-slot` values by default). */
  selectors?: { header?: string; reveal?: string; main?: string };
  /** Pages whose largest content must be solid at first paint, by selector. */
  firstPaint?: readonly { page: string; selector: string }[];
  /** Threshold in layout-shift units. @default 0.01 */
  clsLimit?: number;
  /** Stable-frame count and CPU slowdown for `settles`. @default 5 and 4 */
  settle?: { frames?: number; cpuRate?: number; pages?: readonly string[] };
  /** File of known failures. @default 'e2e/known.json' */
  known?: string;
  /** Hosts a page may talk to besides the app's own. Everything else is aborted and recorded. */
  hosts?: readonly string[];
  /** The fixed day every test runs on. @default '2026-12-01T10:00:00-05:00' */
  now?: Date | string;
}

export function definePageChecks(config: PageChecksConfig): void;
export const test: typeof import('@playwright/test').test;     // extended, see §4 item 10
export const expect: typeof import('@playwright/test').expect;
export function settle(page: Page): Promise<void>;
export const CONDITIONS: readonly Condition[];
export function writeBuildStamp(dir: string, env: Record<string, string>): void;
```

Default conditions (the six the WhyLikeDIs site uses, with the storage keys it uses, which the app
overrides because they are the app's reading-control keys):

| name | viewport | other |
| --- | --- | --- |
| `light-1440` | 1440 x 900 | light |
| `dark-390` | 390 x 844 | dark |
| `zoom-200` | 640 x 400 | `deviceScaleFactor: 2` |
| `reflow-320` | 320 x 256 | WCAG 1.4.10, no sideways scroll |
| `text-150-390` | 390 x 844 | `storage` from the app (text size step) |
| `contrast-more-390` | 390 x 844 | `storage` from the app; `axeRules: ['color-contrast-enhanced']` |

A condition whose `storage` is empty after the app's override is a configuration error, not a
silent default: the check names it.

## 4. The checks

Each check returns findings; a finding is `{ check, page, condition, measured, fix }`. A test
fails when its findings are not empty and prints them through `fixMessage`.

1. **`structure`** (once per page, default condition): exactly one `h1`, a non-empty `title`, one
   `main` (selector default `main#main`), and the first Tab stop is a link whose `href` is `#main`
   and is visible. A page with `redirectsTo` asserts the final URL first.
2. **`axe`** (per page x condition): `@axe-core/playwright` with tags `wcag2a`, `wcag2aa`,
   `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`, plus the condition's `axeRules`. Each
   violation prints `id: help (first three targets)`.
3. **`reflow`** (per page x condition): `scrollWidth - clientWidth <= 0`; the finding is the overflow
   in pixels.
4. **`script-direction`** (per page): a tree walk over text nodes outside `script, style, noscript`;
   for each run matching a configured script, the nearest `[lang]` starts with the script's
   `lang` and the computed `direction` is the script's `dir`. The finding is the first 24
   characters of the run, its `lang` and its `dir`.
5. **`header-on-top`** (per page, phone and desktop): scroll in 120 px steps, two frames each;
   at five x and three y points across the header, `elementFromPoint` is inside the header, a
   dialog, or the header's own menu. A header that scrolls away is not covered. Default selector
   `[data-slot="topbar"]`; a page with no header reports `no header` unless it skips the check.
6. **`reveals-arrived`** (per page, motion on, phone): scroll half a screen at a time, two frames
   each; then poll up to 5 s for zero `[data-slot="reveal"]` elements with computed opacity under
   0.99. The finding is the element's first 40 text characters, `data-revealed` and the
   animations' play states.
7. **`settles`** (named pages x phone, tablet, desktop; Chromium only): CPU throttle through CDP,
   `settle`, then `frames` full-page screenshots with `animations: 'disabled'` 60 ms apart; the
   finding is the 1-based indices that differ from the one before. This is the check that found the
   rounding flicker (a plate drawn twice at two levels of one colour) that a pixel diff cannot tell
   from a change.
8. **`cls`** (named pages, phone): a `PerformanceObserver` for `layout-shift` entries without recent
   input, installed by an init script; after `settle` and a 300 ms wait the sum is under `clsLimit`.
9. **`first-paint-solid`** (each `firstPaint` entry, motion on): at the first frame after
   `DOMContentLoaded`, the selector's element has computed opacity 1 and no animation whose
   progress is under 1 (`getAnimations({ subtree: true })`). The finding is the opacity and the
   running count. This is the proof of whylikedis #106; it is also the guard `starting:` entry
   fades in Interlace's `GoalRing`, `LevelMeter`, `Streak` and `Milestones` need if one of them
   is ever the largest element of a page.
10. **Guards (`stray-requests`, `console-errors`, `now`)**, installed by the extended `page`:
    `page.clock.install({ time: now })`; every request whose host is not `127.0.0.1`,
    `localhost` or in `hosts` is aborted with `blockedbyclient` and recorded; `pageerror` and
    `console` errors are recorded. After a test whose status is the expected one, both lists must be
    empty, except console messages named by an annotation `console-error` (a substring) or a
    page's `expectConsole`. A test that already failed is not also failed here.
11. **`route-coverage`**: `appRoutes(dir, adapter)` minus the page list's `route` values must be
    empty; the message is "add these routes to the page list". Routes with a `[param]` are covered
    by one entry; a not-found route is `/_not-found`.
12. **`build-stamp`**: a global setup runs the verifier as a separate process (the stamp module is
    ESM and loading it in the runner changes how Playwright loads the env module, as the site
    found). `stampProblem(stamp, expected)` returns a reason or null: no stamp file; invalid JSON;
    a key whose value differs. The bin prints the reason and the app's build command (from
    config `buildCommand`) and exits 1.

**Known failures (`ratchet`).** `known.json` holds `{ "known": ["header-on-top home 390"] }`.
For each listed id `test.fail` is set, so it must fail; a listed id that passes fails the suite
with "delete the line if fixed". A failure not listed is red. The file's first key is a comment
saying so.

## 5. Behaviour, states, and the proofs

### 5.1 States of a run

| State | What the reporter says |
| --- | --- |
| Not built / wrong build | `build-stamp` reason and the build command. No test runs. |
| Route not listed | `route-coverage` names each route. |
| Page loaded, check passes | The usual list line. |
| Check fails | The finding block: page, condition, measured value, fix line. |
| Known failure still failing | Expected-fail; one line "known". |
| Known failure now passing | Red: "delete the line from known.json". |
| Stray request | Red after the test: the URLs. |
| Console error | Red after the test: the messages. |

### 5.2 Accessibility of the kit's output

The kit has no UI. Its callers are a person, an agent and CI, each named in the intent. A person
reads the list reporter; an agent reads `--json` (one object per finding, with `fix`); CI reads exit
codes and GitHub annotations through Playwright's `github` reporter. The message text is plain
sentences, no colour-only meaning, no emoji.

### 5.3 Motion

The kit sets `reducedMotion: 'reduce'` for every test by default (determinism) and turns it to
`no-preference` only inside `reveals-arrived` and `first-paint-solid`. It never changes an app's own
motion; it only reads it.

### 5.4 The fixture site (tests that would fail first)

`fixtures/site/` is static HTML served by the kit's selftest. For each check there is a broken
page that must turn exactly that check red and no other, and a clean page that passes every check.
These are written before the checks, and each is shown red on an empty implementation.

| Broken fixture | Check that must fail, and no other |
| --- | --- |
| Two `h1`; no `main`; first Tab stop is not `#main` | `structure` |
| An `<img>` with no `alt` | `axe` |
| A 420 px wide block at 320 | `reflow` |
| Hebrew text with no `lang`, and with `dir=ltr` | `script-direction` |
| A positioned element over the header's right half after 300 px of scroll | `header-on-top` |
| A `data-slot="reveal"` that never gets `data-revealed` | `reveals-arrived` |
| A heading plate whose colour is repainted by a 1-level alternating animation | `settles` |
| A banner that inserts 200 px above the content at 100 ms | `cls` |
| The largest paragraph with `opacity: 0` and a 150 ms transition to 1 on load | `first-paint-solid` |
| A request to `https://tracker.example/` | `stray-requests` |
| `console.error('x')` on load | `console-errors` |
| A routes directory with a page the list lacks | `route-coverage` |
| A stamp with another value for one key | `build-stamp` |

## 6. Test plan

### 6.1 Pure model (`__tests__/model.test.ts`, in the coverage glob at 100, in the mutation scope from the day it merges)

- `scriptRuns`: Hebrew, Arabic, mixed runs, digits and punctuation adjacent to a run, Latin only
  (none), a configured extra script (Thai, `th`, ltr).
- `frameDiff`: all alike returns `[]`; frame 3 differs returns `[3]`; 1-frame input returns `[]`;
  the index is 1-based from the second frame, as in the site's message.
- `coverageGap`: a `[param]` entry covers `/answers/[id]`; `/_not-found` is required when a
  not-found file exists; extra page entries with no route are not an error.
- `ratchetVerdict`: listed and failing is `expected`; listed and passing is `fail-delete`;
  unlisted and failing is `fail`; unlisted and passing is `ok`.
- `stampProblem`: missing, invalid JSON, one wrong key (named), all right (null).
- `fixMessage`: every `CheckId` has a non-empty fix; a finding with no measured value is refused.

### 6.2 The kit's own end to end (`__tests__/selftest.spec.ts`)

Runs `definePageChecks` over `fixtures/site/` and asserts the table in §5.4: each broken page fails
exactly its check, the clean page fails none, a known failure is expected, a stale known entry is
red, and a stray request after a passing test is red. A test asserts `retries` is 0 in the kit's
own config.

### 6.3 Deliberate-break proofs (done by hand once, recorded in the PR, then reverted)

| Break | Test that must go red |
| --- | --- |
| `header-on-top` returns on the first frame without scrolling | selftest: the covered-header fixture passes |
| `reflow` compares against `innerWidth` instead of `clientWidth` | selftest: a page with a vertical scrollbar flags falsely |
| `axe` drops `wcag22aa` | a fixture with a 20 px target (2.5.8) |
| `first-paint-solid` reads opacity after the fade, not on the first frame | the faded-paragraph fixture passes |
| `ratchetVerdict` treats a listed pass as ok | the stale-known case |
| Guards skip a test whose status is not expected, but also skip a passing one | the stray-request case |
| `stampProblem` ignores extra keys in the expected set | the one-wrong-key case |
| `appRoutes` skips the not-found file | the coverage case |

## 7. Stories and docs

The registry docs get a page "Check your pages" with: the config in twenty lines; the six
conditions and what each one proves; the table of check ids; "known.json and why it only shrinks";
and which claims are CI-measured (all of them, on the fixture site) and which are the app's to
measure (its own wall time). No timing or pass-rate figure is quoted before it is measured, with
command and date.

## 8. Performance and size

- Default run is pixel-free and parallel (`fullyParallel: true`); `settles` is the only check
  that throttles, runs on a small named page list, and is Chromium-only.
- Budgets, to be **recorded at first build, then ratcheted**: wall time of the fixture suite in a
  named runner; wall time of WhyLikeDIs' suite before and after; package size.
- Peak concurrent pages is the app's `workers` setting. The package never spawns processes.

## Out of scope

Pixel diffing (the app's own `visual` project, pinned to one image). Native or mobile app tests.
A page crawler. Fake back ends for any vendor. Bundle-size budgets (a separate intent in the same
package when asked for twice). Retrying failed checks. Reporting to a dashboard. Checking
anything Interlace's component tests already prove on a story.

## 9. Open questions, each with the default the build agent takes

| Question | Default |
| --- | --- |
| Package name: `@interlace/e2e` or another? Principle 8 refuses a `<parent>-<thing>` name for a package that is an independent product. | `@interlace/e2e` for the draft; the owner decides at acceptance. It is a test kit for the family, not a product with its own incumbents. |
| Can the storybook visual job import the same conditions table (its baselines already carry `light`, `dark`, `phone`, `rtl`, `text-150`, `contrast-more`)? | Yes if the table is data with no Playwright import; otherwise the kit ships the table and the storybook job keeps a test that its folder names equal the table's names. |
| Is `rtl` a condition? | Not in v1; the site marks scripts instead. Add it when an app asks for it twice. |
| Which selectors are Interlace's? | `[data-slot="topbar"]`, `[data-slot="reveal"]`, `main#main`; each overridable. |
| Run `axe` on every page x condition? | Yes: the site does (about a hundred runs) and the cost is the check's point. An app trims with `skip`, with a reason that prints. |
| Fixed day default? | The site's fixed weekday morning in New York; overridable with `now`. |
| Support Cypress? | No. Playwright only; its `clock`, `route` and CDP session are what the checks stand on. |
| Should `settles` be default-on? | Off unless `settle.pages` is given: it needs a throttled CPU and is the slowest check. |

## Build notes (2026-11-29, built under the owner's waiver of the Design→Build gate)

Open questions, as resolved:

- **Package name: `@interlace/e2e`, `private: true`.** Interlace's two workspace packages besides the CLI
  (`@interlace/ui`, `@interlace/native`) are private and only tagged by changesets; only `interlace-ui`
  (the CLI) is published, through `scripts/release-cli.mjs`. Publishing a second package is a release
  pipeline change and the owner's call, so the kit follows the private convention and flips later.
- **Storybook does not share the table.** Its modes are Storybook globals (`apps/storybook/visual/matrix.ts`),
  a different shape. `@interlace/e2e/model` is Playwright-free, so a later change can import the names.
- **`rtl` is not a condition**, as the table above says. **ESM only** (Node 24 `require(esm)` serves a CJS app).

Differences from the draft, each with its reason:

- **Known failures use `ratchetVerdict` and `judge`, not `test.fail`**, so the message names the id and the
  line to delete. A listed id that no check produces is red too (`the known failures name checks that exist`).
- **`axe` runs the condition's `axeRules` as a second pass.** `AxeBuilder.withRules` replaces `withTags`, so the
  draft's single builder would check only the extra rules under high contrast.
- **Motion is a fixture option (`motion`)**, applied with `emulateMedia`; Playwright 1.60 types no top-level
  `reducedMotion` in `use`. Unset, the kit leaves the app's own setting alone; `definePageChecks` sets `reduce`.
- **`clsPages`** (default every page) names the pages `cls` opens; **`header-on-top`** ids end in the width (`390`).
- **Findings are `check` annotations** (JSON) read by `--reporter=json`; no reporter of its own. The CLI has `routes`,
  `conditions --json` and `checks --json`.
- **Not in the oxmutate scope**: `mutation-ratchet --scope-lock` reads `packages/ui/src` only. The model is at
  100% coverage; its proof is the selftest and the break proofs below.
- **Selftest image:** the pinned image is the one matching the installed `@playwright/test` (1.60.0), chosen by
  `scripts/selftest-docker.sh` as `scripts/visual-docker.sh` does.

Proofs (2026-11-29): `npm run selftest` ran 209 tests in Docker: each of the nine browser checks is red on its
broken fixture (`fixtures/site/broken-*`, in the conditions where it should be) and green on `clean`; the nine
inner-run scenarios cover the clean run, a missing route, a known failure, an unlisted one, a stale one, a typo'd
one, a stray request and a console error, a misconfigured table, and `retries: 0`. Break proof by hand: with
`header-on-top` scrolling disabled, both header tests went red ("must be red on broken-header"); reverted.

Break proofs (2026-11-29, redone properly). Each row: the smallest break, the selftest grep (its `--list` count,
checked to be above zero before the run), red with the break, green once reverted. Run with
`npm run selftest -- --grep "<grep>"`; the stamp row is `npx vitest run __tests__/model.test.ts -t stampProblem`.

| Check or function | Break | Grep | Selected | With the break | Reverted |
| --- | --- | --- | --- | --- | --- |
| `header-on-top` | stop scrolling after the first position (`y += 1e9`) | `header` | 44 | 2 red | green |
| `reflow` | measure against `innerWidth` | `scrollbar` | 2 | 1 red | green |
| `axe` | drop `wcag22aa` | `target-size\|broken-axe` | 40 | 6 red | green |
| `first-paint-solid` | read the opacity after the 600 ms fade, not on the first frame | `first-paint` | 30 | 1 red | green |
| `ratchetVerdict` | a listed pass is `ok` | `listed failure that now passes` | 1 | 1 red | green |
| guards (`test.ts`) | also skip a test that passed | `stray request` | 1 | 1 red | green |
| guards, stray list | do not record the request | `stray request` | 1 | 1 red | green |
| guards, console list | listen for no console type | `stray request` | 1 | 1 red | green |
| `stampProblem` | ignore the last expected key | vitest `stampProblem` | 5 | 3 red | green |
| `appRoutes` | skip the not-found file | `route that no page opens\|not-found file` | 2 | 1 red | green |
| `structure` | drop the h1 count | `broken-structure` | 60 | 1 red | green |
| `structure` | drop the skip-link test | `broken-structure` | 60 | 1 red | green |
| `structure` | drop the main landmark count | `broken-structure` | 60 | 1 red | green |
| `script-direction` | read every direction as `rtl` | `broken-script-direction` | 20 | 1 red | green |
| `reveals-arrived` | treat any opacity as arrived | `broken-reveals` | 20 | 1 red | green |
| `settles` | never report a differing frame | `broken-settles` | 20 | 1 red | green |
| `cls` | raise the limit to 1e9 | `broken-cls` | 20 | 1 red | green |

Four proofs stayed green at first, so the tests were too weak, not the checks. What was added:

- **`reflow`.** The first break (83 tests selected) stayed green: Playwright hides scrollbars, so `clientWidth` equals
  `innerWidth` on every page. `selftest/scrollbar.spec.ts` runs with `--hide-scrollbars` off, on `clean-scrollbar`
  (green) and `broken-reflow-scrollbar` (an overflow narrower than the 15 px scrollbar: red).
- **`axe`.** No fixture touched WCAG 2.2: `broken-target-size` has two adjacent 20 px targets (2.5.8).
- **`header-on-top`.** The overlay in `broken-header` covered the header at scroll 0, so scrolling was never needed;
  it now appears only after scrolling 300 px.
- **`structure`.** One fixture had three defects and the expected message matched any of them, so removing one test
  stayed green. Each defect has its own fixture and message (`broken-structure`, `-skip`, `-main`).
- **`appRoutes`.** The gap scenario listed `/_not-found`, so skipping that file changed nothing. The
  `routes-gap-not-found` scenario omits it.

The `first-paint-solid` row of §6.3 said "reads opacity before the first frame". That break stays red on the faded
fixture (opacity is 0 early); the break that matters is reading *late*, after the fade, as in the table. The full
selftest is 272 tests, green.
