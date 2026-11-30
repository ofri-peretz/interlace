---
'@interlace/ui': patch
---

A form label that wraps onto a second line no longer collapses onto itself. `Label` and `FieldLabel` used `leading-none` (line-height 1), so two wrapped lines touched; WhyLikeDis hit this at 320px on its sessions page. Both now use `leading-snug`, which keeps a single-line label visually close to before and keeps wrapped lines apart. A caller can still override the leading with `className`.

Components: label, form
Kind: Fix
