---
'@interlace/ui': patch
---

An exit ticket whose room sits at the size limit no longer refuses every answer and the host's close. A ticket keeps each player's answers for as long as the room does, so after a long session the answers of phones that left (shown nowhere) filled it, and a new `send`, or closing it (`close`), was refused as full. Such a move now lets go of the answers of players no longer in the room, and only when the result would pass the limit.

Components: exit-ticket, live-room
Kind: Fix
