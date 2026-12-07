---
"@interlace/ui": minor
---

`TimeSeries` takes `scale="log"`. A series two orders of magnitude smaller than another no longer renders as a flat line on the shared y domain. Gridlines are spaced by ratio, and values at or below zero are drawn on the axis floor. The default stays `linear`, so existing charts do not change.

Components: time-series
