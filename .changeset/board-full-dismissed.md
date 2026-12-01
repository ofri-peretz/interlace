---
'@interlace/ui': patch
---

A Q&A board at the room's size limit no longer locks everyone out. The room refuses any move that leaves a board over its limit, so once a crowd's long questions filled it, even the host's `dismiss` was refused as `full` and nothing could be freed. When a move would leave the board over the limit it now drops the dismissed questions, which are shown nowhere. New questions are numbered above every id the board holds, and the newest id is never dropped, so an id is never reused. Votes are unchanged.

Components: question-board
Kind: Fix
