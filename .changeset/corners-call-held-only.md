---
'@interlace/ui': patch
---

Corners share one size check for a pick, a lock and a call, and a call names only a corner the room holds. Behaviour is unchanged: a corner id longer than the 24 characters a started room allows was never one it held, so the extra length check was redundant.

Components: debate-corners, live-room
Kind: Fix
