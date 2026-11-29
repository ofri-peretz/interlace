---
'@interlace/ui': patch
---

The timeline map's tick and lane labels set their size in rem instead of px, so they grow with the reader's browser text size like the rest of the page. They look the same at the default size. The strand field showcase gets the same fix.

Components: timeline-map
