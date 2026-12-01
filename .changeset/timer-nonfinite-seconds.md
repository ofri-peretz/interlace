---
'@interlace/ui': patch
---

A breakout or pair timer given a length that is not a finite number (an emptied field is NaN, a runaway extension is Infinity) no longer ends up as an end time of NaN or Infinity. JSON turns both into null, so the room silently lost its timer. Opening or reopening with such a length now means no timer, and extending by one is ignored.

Components: breakout-room, pair-talk
Kind: Fix
