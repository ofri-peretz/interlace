---
'@interlace/ui': patch
---

The guard that keeps a revealed live activity shut now sits inside the `open` branch of the live collect model instead of repeating the action type on its own line. Behaviour is unchanged: `open: true` on a revealed activity is still refused as `wrong-phase`, and every condition of the guard is now covered by the prediction tests.

Components: prediction
Kind: Fix
