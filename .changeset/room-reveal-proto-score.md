---
'@interlace/ui': patch
---

A reveal now adds points to a player whose id is `__proto__`. The reveal still wrote scores with `scores[id] = ...` on a copied object, which hits the prototype setter for that id, so the player's total stayed where it was. Scores are now built with `Object.fromEntries`, the way `lastPoints` already was. Follow-up to the `__proto__` fix in #412.

Components: live-room
Kind: Fix
