---
"@interlace/ui": patch
---

`ThreadMark` in its `drawing` state no longer loops forever. The woven pair now draws for 2.5 passes (4 s) and then rests fully woven, so it stops before WCAG 2.2.2's 5-second limit for motion without a pause control. The text beside the mark already says it is loading. The `--animate-strand-loop` token is now `strand-loop 1.6s ease-in-out 2.5 forwards`. Reduced motion still shows the woven pair at rest from the start.

Components: thread-mark
Kind: Fix
