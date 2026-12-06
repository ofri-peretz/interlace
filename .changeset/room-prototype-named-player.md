---
'@interlace/ui': patch
---

A player whose id is also an Object.prototype name (`constructor`, `toString`, `valueOf`) can now answer in a live room. The room checked "already answered" with `in`, which also matches inherited keys, so that player's first answer was refused as `already-answered` and the host's progress count showed them as answered before they had. Both checks now look at the room's own answers only.

Components: live-room
Kind: Fix
