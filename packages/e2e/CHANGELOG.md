# @interlace/e2e

## 0.1.0

### Minor Changes

- bdb20c5: Add `@interlace/e2e`, page checks for an app built on Interlace. `definePageChecks({ pages, conditions, routes, firstPaint, settle })` checks every page in six reading conditions (light, dark phone, 200% zoom, 320px reflow, text size 150%, high contrast): one h1, title, main and a skip link, axe at WCAG 2.2 AA (AAA contrast under high contrast), no sideways scroll, language and direction marks on Hebrew and Arabic runs, nothing over the sticky header, reveals that arrive, a stable first paint, layout shift, and a largest content that is solid on the first frame. Every test fails on a request to a stray host or an unexpected console error. `route-coverage` fails when a route is not in the page list, a known-failures file only shrinks, and `buildStamp` refuses a build that is not the one the checks need. Each check is proven red on a broken fixture page and green on a clean one by `npm run selftest`.
