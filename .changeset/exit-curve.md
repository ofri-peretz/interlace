---
"@interlace/ui": patch
---

Select, Combobox, Toast and the top-bar navigation now leave on the `ease-exit` curve and exit
faster than they enter (ENG-82), instead of reusing the enter curve for both directions.

Components: select, combobox, toast, topbar-nav
Kind: Fix
