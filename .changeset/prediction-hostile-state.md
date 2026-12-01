---
'@interlace/ui': patch
---

A prediction no longer breaks on a corrupted room. A prize that overflowed (a `points` of 1e308, or a bold bonus on it) paid out an infinite score; a right call is now worth at most 1000000 points before the bold bonus. A room whose picks or option list went missing threw while the room settled; it now settles with no calls and no scorers.

Components: prediction
Kind: Fix
