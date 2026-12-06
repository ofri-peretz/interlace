---
'@interlace/ui': patch
---

Quadrant no longer throws or runs out of memory on bad input. A point list that is not an array counts as empty, dots that are not objects with two finite numbers are dropped, and a grid size that is huge, infinite or not a number is capped at 100 cells a side (10 when it is not a number) instead of allocating a giant grid. A key nudge with a non-finite step or a dot with a missing coordinate falls back to the default step and the centre.

Components: quadrant
Kind: Fix
