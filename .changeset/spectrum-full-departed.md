---
'@interlace/ui': patch
---

A spectrum whose room has filled up no longer refuses every dot. It keeps a dot for everyone who ever placed one, and a phone that rejoins gets a new id, so over a long session the dots of players who left reached the room's size limit and every `place` was refused as full for the players still there. A move that would leave the spectrum over the limit now drops the dots of players no longer in the room, which are shown nowhere. While there is space nothing is dropped, so a player who rejoins with the same id still finds their dot.

Components: spectrum, live-room
Kind: Fix
