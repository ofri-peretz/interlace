---
'@interlace/ui': minor
---

Nine small browser helpers join the registry: `frame`, `observe`, `events`, `timers`, `media-query`,
`scroll`, `storage`, `clipboard` and `page`. Each one is safe on the server, returns its own
cleanup, and does nothing where the browser lacks the API. Two hooks re-render on change,
`useMediaQuery` and `useOnline`, and both read through `useSyncExternalStore`, so the first render
never shows a stale value. Components that call these APIs will move onto them in a later release.
`useReducedMotion` now reads through `useMediaQuery`, and its result is unchanged.

Components: frame, observe, events, timers, media-query, scroll, storage, clipboard, page, use-reduced-motion
