---
'@interlace/ui': patch
---

Prediction sends a call once. With a controlled `value`, the call stays unlocked until the room echoes it back, so a second tap on "Lock it in" in that gap called `onLock` again, against its "Called once" contract. The component now remembers it has sent the call.

Components: prediction
Kind: Fix
