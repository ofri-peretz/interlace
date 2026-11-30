---
'@interlace/ui': patch
---

A bar with a mark, one action, a Sign in button and an account or Menu button stays on one row from 320px up. On a 375px phone it was about 13px too wide and wrapped the buttons under the mark (and at 320px it wrapped more). Two causes are fixed. `AccountMenu` reserved a 72px minimum width (`--account-menu-room`) even though its invisible Sign in copy already sets the width, so the floor now defaults to 0 (set the variable for more room, as before). `Topbar`'s row and its actions no longer wrap below the `sm` breakpoint, so the actions share the mark's line instead of dropping under it; from `sm` up the row still wraps. Targets keep the height the app gives them, and the mark's name is untouched.

Components: account-menu, topbar
Kind: Fix
