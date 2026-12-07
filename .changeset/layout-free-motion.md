---
'@interlace/ui': patch
---

Progress bars in `TeamBoard` and `CheckIn` and the read line and marker of `Toc` now animate with a
scale transform instead of width or height, so they no longer trigger layout on every frame. They
look the same. A new engagement check (rule E) fails any transition on a layout property.

Components: team-board, check-in, toc
Kind: Fix
