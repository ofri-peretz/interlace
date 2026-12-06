---
'@interlace/ui': patch
---

A revealed live activity (a prediction, a pin drop) can no longer be reopened by an `open` move. Reopening kept the revealed outcome on screen and let phones answer after seeing it, so a late or duplicated `open: true` from the host undid the point of the reveal. `open: true` on a revealed activity is now refused as `wrong-phase`; `clear` is the way to run it again.

Components: prediction
Kind: Fix
