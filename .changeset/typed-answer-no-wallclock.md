---
'@interlace/ui': patch
---

Type answer's long-input test no longer times itself against the clock, which failed on busy CI machines. It now checks that two answers differing only past the 500-character cut are scored as the same answer, which fails if the cut is ever removed.

Components: type-answer
Kind: Fix
