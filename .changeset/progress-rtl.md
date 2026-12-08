---
'@interlace/ui': patch
---

Progress fill mirrors in right-to-left layouts again: the slide offset is a CSS variable that `rtl:` negates, so the fill grows from the inline-start edge in both directions.

Components: progress
Kind: Fix
