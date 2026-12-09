# @interlace/e2e

## 1.0.0

### Major Changes

- d8b7f4e: Interlace is now licensed under the Big Time Public License 2.0.2 instead of MIT. It stays free for personal use, non-profits, schools and government, and for any company that earned under $2M revenue last year (the additional grant at the top of `LICENSE`) or that meets Big Time's small-business terms. Companies above that need a commercial license. Versions published before this release stay MIT.

  Components: none
  Kind: Breaking
  Migration: Nothing changes in your code. If your company earned $2M or more last year, request a commercial license at https://github.com/ofri-peretz/interlace/issues/new?title=Commercial%20license. You have 128 days after your company stops qualifying.

## 0.1.0

### Minor Changes

- bdb20c5: Add `@interlace/e2e`, page checks for an app built on Interlace. `definePageChecks({ pages, conditions, routes, firstPaint, settle })` checks every page in six reading conditions (light, dark phone, 200% zoom, 320px reflow, text size 150%, high contrast): one h1, title, main and a skip link, axe at WCAG 2.2 AA (AAA contrast under high contrast), no sideways scroll, language and direction marks on Hebrew and Arabic runs, nothing over the sticky header, reveals that arrive, a stable first paint, layout shift, and a largest content that is solid on the first frame. Every test fails on a request to a stray host or an unexpected console error. `route-coverage` fails when a route is not in the page list, a known-failures file only shrinks, and `buildStamp` refuses a build that is not the one the checks need. Each check is proven red on a broken fixture page and green on a clean one by `npm run selftest`.
