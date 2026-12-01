---
'@interlace/ui': patch
---

Reactions no longer go silent after the host clears or restarts them. The room numbered each reaction from its count (`r1`, `r2`, …) and a clear started the count again at zero, but a screen floats each id once and remembers every id it has seen, so after a clear the new `r1` to `rN` looked already seen and nothing floated until the count passed the old one. The count now carries on through a clear or restart, so an id is never reused. Totals and the rate limit still start over.

Components: reactions
Kind: Fix
