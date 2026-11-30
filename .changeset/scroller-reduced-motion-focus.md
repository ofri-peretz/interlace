---
'@interlace/ui': patch
---

Scroller is keyboard reachable when reduced motion turns it into a plain scroll box. With `prefers-reduced-motion: reduce` the viewport scrolls by hand, so it now takes focus (`tabIndex=0`) and shows an inset focus ring, letting keyboard users scroll it.

Components: scroller
Kind: Fix
