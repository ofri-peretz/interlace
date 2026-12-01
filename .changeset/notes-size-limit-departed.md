---
'@interlace/ui': patch
---

A sticky-note board at the room's size limit no longer locks everyone out. Only the 200-note count let go of notes from phones that left (a rejoining phone gets a new id), so a board of long notes could reach the size limit first and the room refused every new note as `full`. The board now lets those notes, and their moves, go at either limit before it refuses.

Components: note-board
Kind: Fix
