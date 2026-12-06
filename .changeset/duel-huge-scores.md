---
'@interlace/ui': patch
---

A duel link no longer carries a round score so large that the totals overflow. A link is untrusted input, and a round of `1e308` is a finite number, so two of them summed to `Infinity`: against another such link the duel was a tie with a margin of `NaN`, and against an honest one the margin read `Infinity`. `decodeDuel` and `encodeDuel` now refuse a challenge with a round beyond a billion points either way (`DUEL_LIMITS.points`), so every total and margin stays a finite number.

Components: duel
Kind: Fix
