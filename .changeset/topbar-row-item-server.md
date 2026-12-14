---
'@interlace/ui': patch
---

Topbar's nav links keep their padding, colour and focus ring when Topbar renders on the server. Before, the shared class string came from a client module, so the server got a placeholder and the links lost their styling. The string now lives in `topbar-row-item.ts`. `topbar-nav` still exports `TOPBAR_ROW_ITEM`, so imports of it keep working. If you copied Topbar earlier, run `shadcn add` again to get the new file.

Components: topbar, topbar-nav
