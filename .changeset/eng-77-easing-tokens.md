---
"@interlace/ui": patch
---

Easing now comes only from the motion tokens: charts, ambient effects and game fades read
`motionEase()` or the `ease-enter` class instead of a hand-typed curve, so retuning
`--ease-enter`, `--ease-exit` or `--ease-move` retunes them too.

Components: answer-pad, dot-plot, gradient-mesh, grid-field, interlace-weave, pin-drop, room-goal, seat-chart, share-chart, sheen, sheen-text, thread-steps, time-series
