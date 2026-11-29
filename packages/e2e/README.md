# @interlace/e2e

Page checks for an app built on Interlace. Point it at your built site and a list of pages; it checks
every page in every reading condition, in a real browser, with Playwright.

`private: true` for now, like `@interlace/ui` and `@interlace/native`: it is tagged by changesets and
not yet published to npm. Peers: `@playwright/test` and `@axe-core/playwright`. No other dependency.

## Use

```ts
// e2e/pages.spec.ts
import { CONDITIONS, definePageChecks, withStorage } from '@interlace/e2e';

definePageChecks({
  pages: [
    { name: 'home', path: '/', route: '/' },
    { name: 'answer-1', path: '/answers/1/', route: '/answers/[id]' },
    { name: 'not-found', path: '/nope/', route: '/_not-found', status: 404, expectConsole: ['404'] },
  ],
  conditions: withStorage(CONDITIONS, {
    'text-150-390': { 'my-text-size': '2xl' }, // the keys are your reading controls'
    'contrast-more-390': { 'my-contrast': 'more' },
  }),
  routes: { dir: 'app', adapter: 'nextApp' }, // every route must be in `pages`
  firstPaint: [{ page: 'home', selector: '[data-slot="hero"]' }],
  settle: { pages: ['home'] },
});
```

Set `retries: 0` in your Playwright config. Build with a stamp (`writeBuildStamp`) and refuse a wrong
build with `globalSetup: buildStamp({ dir, expect, buildCommand })`.

## Reading conditions

| Name | What it proves |
| --- | --- |
| `light-1440` | the desktop default |
| `dark-390` | the dark scheme on a phone |
| `zoom-200` | 200% browser zoom (640 CSS px) |
| `reflow-320` | WCAG 1.4.10: no sideways scroll at 320 CSS px |
| `text-150-390` | the text-size step at 150% (your storage keys) |
| `contrast-more-390` | the high-contrast setting, axe at AAA contrast (your storage keys) |

A condition with empty `storage` is a configuration error that names it.

## Checks

| Id | Per | Fails when |
| --- | --- | --- |
| `structure` | page | not exactly one `h1`, empty title, not one `main`, first Tab stop is not the skip link |
| `axe` | page x condition | axe finds a WCAG 2.2 AA or best-practice violation (plus the condition's `axeRules`) |
| `reflow` | page x condition | the page scrolls sideways |
| `script-direction` | page | a Hebrew or Arabic run lacks its `lang` or reads left to right |
| `header-on-top` | page x phone, desktop | something paints over the sticky header while scrolling |
| `reveals-arrived` | page | a `data-slot="reveal"` has not arrived 5 s after a brisk scroll (motion on) |
| `settles` | named pages x 3 widths | full-page frames, a moment apart on a throttled CPU, differ |
| `cls` | pages | layout shift is over `clsLimit` (0.01) |
| `first-paint-solid` | named selectors | the largest content is faded or animating on the first frame (motion on) |
| `route-coverage` | run | a route under your routes directory is not in `pages` |
| `stray-requests`, `console-errors` | every test | a request to another host, or a console error nobody expected |
| `build-stamp` | run | the build is not the one the checks need |

Every failure prints the page, the condition, the measured value and a `fix:` line. Each result is also a
`check` annotation (JSON: id, result, findings), so `--reporter=json` serves an agent.

## known.json

`{ "known": ["axe home dark-390"] }`. A listed failure is expected; once it passes, the suite goes red
until you delete the line. A listed id no check produces is red too. The list only shrinks.

## The kit proves itself

`npm run selftest` (in the pinned Playwright image, needs Docker) runs every check against a broken
fixture page (`fixtures/site/broken-*`) and a clean one, and runs `definePageChecks` as an app would.
`npm test` holds the pure model, routes, stamp and CLI at 100% coverage. Pixel diffing is not here: keep it
in a separate project of your own, pinned to one machine image.

CLI: `interlace-e2e routes <dir> [--listed routes.json]`, `interlace-e2e conditions --json`,
`interlace-e2e checks --json`, `e2e-require-build <dir> --expect <json> --run "<cmd>"`.
