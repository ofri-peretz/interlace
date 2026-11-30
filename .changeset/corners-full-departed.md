---
'@interlace/ui': patch
---

Debate corners whose room has filled up no longer refuse every pick. They keep a pick for everyone who ever chose a corner, and a phone that rejoins gets a new id, so over a long session the picks of players who left reached the room's size limit and every `pick` was refused as full for the players still there. A move that would leave the corners over the limit now drops the picks of players no longer in the room, which are counted nowhere. While there is space nothing is dropped, so a player who rejoins with the same id keeps their corner.

Components: debate-corners, live-room
Kind: Fix
