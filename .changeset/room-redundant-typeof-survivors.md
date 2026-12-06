---
'@interlace/ui': patch
---

Two redundant `typeof` tests are gone from the live room's input checks: a move's timestamp and the numbers read back from a saved activity are now tested with `Number.isFinite` alone, which is already false for anything that is not a number. A missing, string or NaN timestamp is still refused as `bad-action`; behaviour is unchanged.

Components: live-room
Kind: Fix
