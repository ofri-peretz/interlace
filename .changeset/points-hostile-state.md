---
'@interlace/ui': patch
---

The points split no longer breaks on hostile or malformed room state. One person's `null`, array or text split used to throw inside `totalPoints` and take the whole room's totals down with it; it is now left out like any other invalid split. A host rule of `NaN`, `Infinity`, a negative budget or a zero step used to make every split pass (or none); each now falls back to its default (100 points, steps of 10). Duplicate option ids are listed and counted once, a `NaN` or infinite nudge changes nothing, and amounts that are not finite numbers count as nothing in `spentOf`.

Components: points-split
Kind: Fix
