---
'@interlace/ui': patch
---

`ReactionStream` no longer replays the room's recent reactions on a phone or screen that joins late, refreshes or reconnects. Its state arrives after the first render, and it used to float all of it at once. `useRoomReactions` now returns `ready`; wire it to `ReactionStream.ready`.

Components: reactions
