---
'@interlace/ui': patch
---

A Q&A board no longer fills up with questions from phones that left. A phone that rejoins gets a new player id, so the questions of the old id stay in the room's slice, shown nowhere, and over a long session they pushed the board past the room's size limit until every live player's `ask` was refused as `full`. When a move would leave the board over the limit it now drops the dismissed questions first and then the questions of players no longer in the room. The newest id is kept so an id is never reused, and nothing is dropped while the board fits.

Components: question-board
Kind: Fix
