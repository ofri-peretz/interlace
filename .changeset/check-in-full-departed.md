---
'@interlace/ui': patch
---

A check-in whose room has filled up no longer refuses every pick, or the host's next round. It keeps a pick for everyone who ever chose a mood, in every round, and a phone that rejoins gets a new id, so over a long session the picks of players who left reached the room's size limit and each `pick` and `round` was refused as full. A move that would leave the check-in over the limit now drops the picks of players no longer in the room, which are counted nowhere. While there is space nothing is dropped, so a player who rejoins with the same id keeps their mood.

Components: check-in, live-room
Kind: Fix
