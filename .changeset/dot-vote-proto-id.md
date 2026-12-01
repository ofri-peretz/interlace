---
'@interlace/ui': patch
---

A dot vote no longer loses the dots on an idea whose id is named like an object member, such as `__proto__`. The cleaned ballot was a plain object, so assigning to that key was swallowed and the idea showed no dots while the person's dots were still spent. The ballot is now read by own key and the cleaned ballot written with a defined property, so every idea counts the dots it was given.

Components: dot-vote
Kind: Fix
