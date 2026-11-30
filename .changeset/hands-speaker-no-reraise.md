---
'@interlace/ui': patch
---

Raised hands no longer put the person who has the word back in the line. A raise from the current speaker (a second phone, or a tap that was already in flight when the host called them) was accepted, so they showed as speaking and as next in line at once, and kept a hand up after the host finished. The room now refuses it as `wrong-phase`; a hand raised after `done` still joins the line.

Components: raise-hand
Kind: Fix
