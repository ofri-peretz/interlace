---
'@interlace/ui': patch
---

The Q&A board no longer pins or takes votes for a question whose asker has left. A host screen that still listed such a question could pin it; every screen hides it, so the visible pin was replaced by an invisible one, and a vote went to a question nobody can see. The room now refuses a pin or vote on a departed player's question as `bad-action`.

Components: reactions
Kind: Fix
