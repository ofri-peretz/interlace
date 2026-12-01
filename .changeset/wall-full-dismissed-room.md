---
'@interlace/ui': patch
---

The open wall no longer locks everyone out once 300 posts have gone through it. Dismissed posts are archived and shown nowhere, but they kept counting toward the 300-post cap, so a few spammers whose posts the host dismissed could fill the wall and every later post was refused as `full` until the host cleared it. A full wall now lets go of its dismissed posts to take a new one, and refuses as `full` only when 300 posts are waiting or showing.

Components: text-wall
Kind: Fix
