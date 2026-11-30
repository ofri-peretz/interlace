---
'@interlace/ui': patch
---

An open wall no longer fills up with posts from phones that left. A phone that rejoins gets a new player id, so the posts of the old id stay in the room's slice, read by no screen, and over a long session they pushed the wall to its 300-post (or room size) limit until every live player's `post` was refused as `full`. When the wall is full, a `post` now lets go of the posts of players no longer in the room, as it already did for dismissed ones, before it refuses. The newest id is kept so an id is never reused, and nothing is dropped while the wall has room.

Components: text-wall, live-room
Kind: Fix
