---
'@interlace/ui': patch
---

Ranking no longer drops every ranking when the same item id appears twice in the list. `isFullRanking` compared a ranking's length with the listed items, so a repeated id made every ranking look incomplete: `tallyRankings` counted nobody and `roomAgreement` read null. An id listed twice now counts as one item.

Components: ranking
Kind: Fix
