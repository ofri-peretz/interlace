---
'@interlace/ui': patch
---

The source chip on a `Citation` no longer clips its text. The label is `overflow: hidden` so a long publisher list can end in an ellipsis, but it sat on a `leading-none` line box one em tall, which cut about 3px off descenders and ascenders (g, y, p, and accents). The label now has its own 16px line box, so the chip stays 16px tall and its tap target is unchanged.

Components: citation
Kind: Fix
