---
'@interlace/ui': minor
---

Endless effects now have a pause button, and short ones stay short. GradientMesh, SkyBackdrop, ThreadLines, GridField, Starfield, FlowField and RotatingText render a new PauseControl, with `pauseLabel` and `playLabel` props to translate it. Sheen, SheenText and EdgeGlow stop within five seconds and do not start again. CountUp, DrawOn and Marker default to 600 ms; pass `duration` for longer.

Components: pause-control, gradient-mesh, sky-backdrop, thread-lines, grid-field, starfield, flow-field, rotating-text, sheen, sheen-text, edge-glow, count-up, draw-on, marker, hero-cosmic
