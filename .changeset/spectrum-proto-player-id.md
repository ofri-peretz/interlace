---
'@interlace/ui': patch
---

The spectrum no longer loses the dot of a player whose id is `__proto__`. The room accepts any id, the spectrum took that player's dot, and the next read (or the next player's dot) dropped it because the dots were assigned onto a plain object. They are now read as plain data, so every screen shows the dot.

Components: spectrum, live-room
Kind: Fix
