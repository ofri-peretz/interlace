---
'@interlace/ui': patch
---

The room join-code expiry check no longer carries a redundant `typeof` test. `Number.isFinite` is already false for anything that is not a number, so a missing or non-numeric join time still counts as expired and behaviour is unchanged.

Components: live-room
Kind: Fix
