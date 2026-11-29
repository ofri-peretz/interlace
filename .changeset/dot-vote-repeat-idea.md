---
'@interlace/ui': patch
---

DotVote no longer loses dots when the same idea id appears twice in the list. `cleanBallot` spent the dot limit once per repeat, so ideas after the repeat got fewer dots than the person placed, and `tallyDots` (which already counted an idea once) disagreed with it.

Components: dot-vote-model
Kind: Fix
