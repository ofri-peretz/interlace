---
'@interlace/ui': patch
---

The room goal tally now keeps the highest points a person scored in a round with one `Math.max` instead of a compare-and-replace, and sorts the milestones without a redundant copy. Behaviour is the same; new tests pin a non-string round, zero points, a milestone exactly at the total, milestone order and the streak bar.

Components: room-goal
Kind: Fix
