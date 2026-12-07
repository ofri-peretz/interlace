---
'@interlace/ui': patch
---

Components now reach the browser through the shared helpers (`frame`, `observe`, `events`, `timers`,
`media-query`, `scroll`, `storage`, `clipboard`, `page`) instead of calling the APIs themselves. Each
helper returns its own cleanup and does nothing where an API is missing, so `DecodeText` and
`Starfield` no longer throw in a browser without `IntersectionObserver` or `ResizeObserver`. A
callback of yours that throws (`onShare`, `onCopied`) is no longer swallowed; the error now reaches you.
Reinstalling a component brings in the helpers it needs.

Components: agenda, app-header-edge, carousel, celebrate, code-block, command-palette, commitment, count-up, daily-puzzle, decode-text, dialogue-stepper, dot-plot, draw-on, duel, edge-glow, flip-card, gradient-mesh, grid-field, install-prompt, join-code, lint-playground, live-room, marker, multi-step-form, photo-upload, podium, pointer-surface, prose, pull-to-refresh, reading-strand, reminder-offer, reveal, rotating-text, scroller, seat-chart, share-buttons, share-card, share-chart, sheen, sheen-text, sky-backdrop, split-text, stagger-list, standings, starfield, thread-lines, thread-steps, time-slider, timeline-map, timer-ring, toc, topbar-scroll-edge, view-transition
