---
'@interlace/ui': patch
---

A rating, quadrant, pin, ranking, points split, dot vote, prediction or typed-answer room at the size limit no longer locks the host out of closing or revealing it. Closing (`open: false`) or revealing makes the slice a few characters longer, so on a room sitting at the limit the move was refused as full while answers from phones that left (shown nowhere) filled it. Such a move now lets go of the answers of players no longer in the room, and only when the result would pass the limit.

Components: rating, quadrant, pin-drop, ranking, points-split, dot-vote, prediction, live-room
Kind: Fix
