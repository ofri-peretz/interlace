---
'@interlace/ui': patch
---

Raised hands no longer give the word to someone who has left. A host screen that still listed a departed player's hand could call them by name; the room accepted it, every screen then hid the speaker, and the person who really had the word was dropped. The room now refuses a named call for a player who is not in the room as `bad-action`; calling the next in line already skipped them.

Components: reactions
Kind: Fix
