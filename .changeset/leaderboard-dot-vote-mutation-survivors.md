---
'@interlace/ui': patch
---

The leaderboard model drops two branches that changed nothing (`slice(0, undefined)` already keeps every row, and no entry has an undefined id). Behaviour is the same; a new test pins the tiebreak when the lower one arrives first, and the three remaining dot-vote and leaderboard survivors are recorded as equivalent with a reason.

Components: leaderboard, dot-vote
Kind: Fix
