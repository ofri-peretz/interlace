---
'@interlace/ui': patch
---

Dialog and Sheet close buttons are 44px targets, like Drawer's. The corner X was the 16px icon
alone, under the 24px floor of WCAG 2.2 SC 2.5.8, so a thumb that missed it hit the page behind.
DialogHeader and SheetHeader keep their titles clear of it. `close-target-lock` keeps every
icon-only close at 24px or more, and 44px in a corner.

Components: dialog, sheet
Kind: Fix
