---
'@interlace/ui': patch
---

Order game no longer throws a TypeError, hangs or scores NaN on malformed input from a phone. A non-array order is refused with a RangeError, a list over 500 items is refused instead of running a quadratic pair score (50,000 items took about 22 seconds), a non-finite `maxPoints` falls back to 100, and a move with a NaN position leaves the order unchanged instead of shifting the first item.

Components: order-game
Kind: Fix
