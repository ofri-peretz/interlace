---
'@interlace/ui': patch
---

AccountMenu keeps its room in any typeface. The control now holds a hidden, inert copy of the Sign in button in every state, so the reserved width grows to that button in the app's own font and label, and the top bar no longer shifts when the state changes in a font wider than the one the 4.5rem default was measured in. `--account-menu-room` still raises the minimum.

Components: account-menu
