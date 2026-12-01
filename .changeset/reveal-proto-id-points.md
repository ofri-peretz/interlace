---
'@interlace/ui': patch
---

A live room's `reveal` now scores a player whose id is `__proto__`. The round's points were read and written with plain property access, so that player's points were read as 0 and their entry in `lastPoints` was dropped. Points are now read from own keys and `lastPoints` is built with `Object.fromEntries`, so the id is kept as data.

Components: live-room
Kind: Fix
