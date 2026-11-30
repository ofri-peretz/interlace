---
'@interlace/ui': patch
---

`Topbar` wraps its actions under the mark again when they do not fit, so 150% text on a phone no longer puts the action buttons over the mark (the mark's link then failed the 24px target-size check). The mark takes a zero flex basis below the collapse width, so a phone bar of mark, button, Sign in and Menu still stays on one row from 320px: only the actions' own width can break the line.

Components: topbar
Kind: Fix
