---
'@interlace/ui': patch
---

CheckIn no longer counts a late-arriving mood in the wrong round. A phone that tapped during one round and had its pick delivered after the host asked the next was recorded as an answer to the new round, skewing the shift between rounds. `useRoomCheckIn` now sends the round with each pick and the room refuses one for a round that is no longer open.

Components: check-in
Kind: Fix
