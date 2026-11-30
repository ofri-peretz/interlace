---
'@interlace/ui': patch
---

A check-in or corners room the players who left have filled up can still be moved on by the host. Closing a check-in writes `"open":false`, one character longer than `"open":true`, and calling a corner writes its id where `null` stood, so a room whose size sat at the room's limit had every close or call refused as full. A move that would not fit now drops the picks of players no longer in the room, which are shown nowhere. While there is space nothing is dropped.

Components: check-in, debate-corners, live-room
Kind: Fix
