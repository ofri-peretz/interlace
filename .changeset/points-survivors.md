---
'@interlace/ui': patch
---

The points model drops guards that `Number.isFinite` already covers, so each remaining check is tested on its own. Behaviour is unchanged: a split amount or host rule that is not a finite number is still refused or falls back, and a room whose options are not a list totals nothing.

Components: points-split
Kind: Test
