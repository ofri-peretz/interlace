---
"@interlace/ui": patch
---

The topbar hover pill now spans the row and is clipped to the hovered item with `clip-path: inset(… round)`, so sliding between items no longer animates `width` (a layout property) and the rounded ends never stretch.

Components: topbar-nav
Kind: Fix
