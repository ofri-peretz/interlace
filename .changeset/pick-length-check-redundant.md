---
'@interlace/ui': patch
---

Debate corners and check-in no longer test the length of a picked id before looking it up. The lookup already refuses an id that is not on the list, with the same refusal, so the extra check could never change an outcome. No visible change.

Components: debate-corners, check-in
Kind: Fix
