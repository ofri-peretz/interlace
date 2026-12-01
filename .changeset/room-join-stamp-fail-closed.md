---
'@interlace/ui': patch
---

An expired room code no longer admits a join whose time stamp is not a real number. `codeExpired` only treated a missing stamp as expired, so a join with `at: NaN`, `null` (what JSON makes of NaN) or text compared false against the expiry and got in after the code had closed. Any stamp that is not a finite number now counts as expired while the room has an expiry; reconnects of known players are unchanged.

Components: live-room
Kind: Fix
