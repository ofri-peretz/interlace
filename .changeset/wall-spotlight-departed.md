---
'@interlace/ui': patch
---

The open wall no longer spotlights a post whose author has left. A host screen that still listed such a post could spotlight it; every screen hides it, so the host's spotlight landed on nothing. The room now refuses it as `bad-action`, as the Q&A board does for a pin.

Components: text-wall
Kind: Fix
