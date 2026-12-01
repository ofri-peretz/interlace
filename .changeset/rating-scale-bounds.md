---
'@interlace/ui': patch
---

Rating whose scale has an infinite or huge bound no longer hangs. A host config with a `max` of Infinity, a `min` of -Infinity or a range of a billion steps built a step list that never ended, and froze the page. A bound that is not a finite number now falls back to the default (1 to 5), and a scale holds at most 1000 steps.

Components: rating
Kind: Fix
