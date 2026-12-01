---
'@interlace/ui': patch
---

A sticky-note board no longer fills up with notes from phones that left. A phone that rejoins gets a new player id, so the notes of the old id stay in the room's slice, shown nowhere, and over a long session they pushed the board to its 200-note limit until every live player's `add` was refused as `full`. When the board is full, an `add` now lets go of the notes (and moves) of players no longer in the room before it refuses. Nothing is dropped while the board has room.

Components: note-board
Kind: Fix
