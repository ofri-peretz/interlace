---
'@interlace/ui': patch
---

Moving a sticky note at the room's size limit no longer fails. A move adds a record to the room's state, and the room refuses a state over its limit, so a board filled by notes from phones that left (a rejoining phone gets a new id) refused every move as `full` until someone added a note. A move that does not fit now lets those notes, and their moves, go first, as adding a note does.

Components: note-board
Kind: Fix
