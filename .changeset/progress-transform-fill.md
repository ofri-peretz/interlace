---
"@interlace/ui": patch
---

Progress animates its fill with a transform instead of `width`, so a moving bar no longer re-lays out the track on every frame. The fill spans the track and slides by the remaining percentage; the ARIA value is unchanged, an indeterminate bar is untouched, and the slide is skipped under reduced motion.

Components: progress
Kind: Fix
