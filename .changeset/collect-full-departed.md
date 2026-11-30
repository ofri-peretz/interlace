---
'@interlace/ui': patch
---

Rating, quadrant, pin drop, ranking, points split, dot vote, prediction and typed answer whose room has filled up no longer refuse every answer. They keep an answer for everyone who ever sent one, and a phone that rejoins gets a new id, so over a long session the answers of players who left reached the room's size limit and every `send` was refused as full for the players still there. A move that would leave the activity over the limit now drops the answers of players no longer in the room, which are shown nowhere. While there is space nothing is dropped, so a player who rejoins with the same id keeps their answer.

Components: rating, quadrant, pin-drop, ranking, points-split, dot-vote, prediction, live-room
Kind: Fix
