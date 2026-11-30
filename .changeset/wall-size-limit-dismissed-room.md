---
'@interlace/ui': patch
---

The open wall no longer locks everyone out when long posts fill it past the room's size limit. A wall of long posts reaches the room's 60,000-character limit well before 300 posts, and dismissed posts (archived, shown nowhere) kept counting toward it, so the room refused every later post as `full` until the host cleared it. The wall now lets go of its dismissed posts when a new post would not fit, and refuses as `full` itself only when nothing is left to let go of.

Components: text-wall
Kind: Fix
