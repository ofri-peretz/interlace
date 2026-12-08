---
"@interlace/ui": patch
---

DrawOn, Reveal, Marker and SplitText now set their end-state attribute (`data-drawn`, `data-revealed`, `data-marked`) under reduced motion too, so code that waits for it reaches the same end state with motion off (ENG-88).

Components: draw-on, reveal, marker, split-text
Kind: Fix
