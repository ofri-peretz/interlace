---
'@interlace/ui': patch
---

Page view transitions now time themselves from the motion tokens (`--duration-base` out,
`--duration-medium` in) instead of raw 180ms/300ms, so retuning the scale retimes them (ENG-83).

Components: view-transition
