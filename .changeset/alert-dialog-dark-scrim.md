---
'@interlace/ui': patch
---

`AlertDialog` dims the page in dark mode. Its backdrop used the text colour, which turns light in dark mode and washed the page out; it now uses the same black as `Dialog`, `Sheet` and `Drawer`.

Components: alert-dialog
