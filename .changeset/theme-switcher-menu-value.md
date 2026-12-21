---
'@interlace/ui': patch
---

ThemeSwitcher builds against the newer Base UI menu, whose `onValueChange` passes `unknown`: it now checks the value is a theme or colour scheme before setting it.

Components: theme-switcher
