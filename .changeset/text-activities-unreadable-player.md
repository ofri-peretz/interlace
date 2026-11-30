---
'@interlace/ui': patch
---

The word cloud, open wall and note board refuse a word, post or note from a player whose id is empty or over 64 characters. The room accepts any id, but their readers drop those, so the contribution was accepted, shown for a moment and then lost on the next read. It is now refused up front, as the one-answer activities, Q&A board, reactions, hands and spectrum already do.

Components: word-cloud, text-wall, note-board, live-room
Kind: Fix
