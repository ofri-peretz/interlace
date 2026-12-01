---
'@interlace/ui': patch
---

A person whose phone clock ran ahead is no longer rate-limited from reacting until the room's time catches up. Their stamps, later than the reaction being judged, counted as inside the window for good; they now count as out of it, so the next reaction is allowed and the budget forgets them.

Components: reactions
Kind: Fix
