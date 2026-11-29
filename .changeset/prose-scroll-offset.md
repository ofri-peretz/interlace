---
'@interlace/ui': patch
---

Prose headings clear a sticky header. Their scroll margin was a fixed 4rem, so on a page whose header is taller (the one that sets `--reading-offset`, as `ReadingLayout` already honours) a deep link landed the heading underneath it. The margin is now 4rem plus `--reading-offset`; with the variable unset it is the 4rem it always was.

Components: prose
Kind: Fix
