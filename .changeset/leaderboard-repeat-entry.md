---
'@interlace/ui': patch
---

Leaderboard no longer counts one player twice when the same entry arrives twice (a repeated or re-sent message). `rankEntries` gave each copy its own row and rank, and `buildBoard` counted both toward `minPlayers`, so one person sending twice could lift a small board over its privacy minimum. An id now counts once and the latest entry wins.

Components: leaderboard-model, leaderboard
Kind: Fix
