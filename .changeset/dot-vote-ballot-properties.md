---
'@interlace/ui': patch
---

Dot vote's cleaned ballot is now pinned to hand back ordinary properties (writable, deletable and listed), including for an idea named `__proto__`, so a later change to how the ballot is built cannot quietly make its entries read-only.

Components: dot-vote
Kind: Fix
