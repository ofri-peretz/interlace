---
'@interlace/ui': patch
---

The open wall no longer locks the host out of moderating when it is at the room's size limit. Dismissing a post, spotlighting one or closing the wall makes the slice a few characters longer, so on a wall sitting just under the limit the room refused the move as full, and posts from phones that left (shown nowhere) kept filling it. Such a move now lets go of the posts of players no longer in the room, and only when the result would pass the limit.

Components: text-wall
Kind: Fix
