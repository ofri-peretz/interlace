---
'@interlace/ui': patch
---

Dropped a size check from the ranking room's "is this a full ranking" test that could never change its answer: a ranking with the same number of places as items that names every item once already cannot hold anything else. Which rankings count is unchanged.

Components: ranking
Kind: Fix
