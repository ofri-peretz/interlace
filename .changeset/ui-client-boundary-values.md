---
"@interlace/ui": patch
---

Server components get real values instead of client references: `RadialWeave`'s chart constants, `lib/scroll`'s `matchesMedia` and `Pagination`'s `buttonVariants` now come from modules without "use client". The old exports still work.

Components: radial-weave, time-series, media-query, match-media, scroll, pagination
