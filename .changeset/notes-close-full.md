---
'@interlace/ui': patch
---

A note board the room has filled up can still be closed by the host. Closing writes `"open":false`, one character longer than `"open":true`, so a board whose size sat at the room's limit (filled by notes of phones that left, which rejoin with new ids) had every close refused as full. A close that would not fit now drops the notes of players no longer in the room, and their moves, which are shown nowhere. While there is space nothing is dropped.

Components: note-board, live-room
Kind: Fix
