---
'@interlace/ui': patch
---

A live-room reaction from a player whose id is an Object.prototype key (`constructor`, `toString`, `__proto__`) no longer throws. The rate limit looked the id up on a plain object and got an inherited function, so `allowReaction` raised a TypeError and the room could not count that player's reaction. The budget now reads own keys only, and a `__proto__` player's rate limit survives a JSON save and restore.

Components: reactions, live-room
Kind: Fix
