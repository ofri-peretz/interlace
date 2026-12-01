---
'@interlace/ui': patch
---

The open wall's spotlight no longer repeats an id-length check that reading the wall already makes. A post whose id is over 24 characters never survives the read, so removing the check changes no behaviour.

Components: text-wall
Kind: Fix
