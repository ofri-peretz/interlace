---
"@interlace/ui": patch
---

Spacing now sits on an 8px grid with a 4px half step, so padding, margins and gaps line up across components. Classes on the off-grid steps 0.5, 1.5, 2.5 and 3.5 (2, 6, 10 and 14px) snap to 1, 2, 2 and 4, and arbitrary or stylesheet spacing values snap to the nearest 4px. Some controls get slightly shorter (a `py-2.5` row is now `py-2`) or slightly roomier (`py-0.5` chips are now `py-1`).

Components: none
Kind: Fix
