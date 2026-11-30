---
'@interlace/ui': patch
---

Pair talk no longer ends up with two pairs under one id. A corrupted pairs slice could hold two pairs with the same id, so "new card" changed both, and a newcomer pair was numbered from the largest id, which an id like `a1e999` turns into infinity, so every newcomer pair got the same id. A slice with a repeated pair id now reads as no pairs, and a newcomer pair takes the first `aN` that is free.

Components: pair-talk
Kind: Fix
