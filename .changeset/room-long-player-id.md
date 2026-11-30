---
'@interlace/ui': patch
---

A player whose id is longer than 64 characters no longer has their moves swallowed. The room does not bound a player's id, but every reader of a live activity drops anything over 64 characters, so a dot, reaction, raised hand or question from such a player was acknowledged and then never appeared on any screen. The activities now refuse it as `bad-action`, so the phone learns the move did not land.

Components: live-room, question-board, reactions, spectrum
Kind: Fix
