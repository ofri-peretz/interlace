---
'@interlace/ui': patch
---

A word cloud no longer fills up with words from phones that left. A phone that rejoins gets a new player id, so the words of the old id stay in the room's slice, shown nowhere, and they counted toward the 600-word cap (and the room's size limit) until every live player's word was refused as `full`. When the cloud is at either limit it now lets go of the words of players no longer in the room before it refuses, and keeps everything while it fits.

Components: word-cloud, live-room
Kind: Fix
