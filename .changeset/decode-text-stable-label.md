---
'@interlace/ui': patch
---

`DecodeText` keeps its final text in an sr-only node while the decode animates an aria-hidden layer, so screen readers never hear glyph noise and the width stays reserved. ENG-74.

Components: decode-text
