---
'@interlace/ui': patch
---

DialogueStepper no longer drops keyboard focus to the page. Back from the second step and Start over disable themselves while focused, so focus fell to the body and the page jumped to the top; both now hand focus to the first step's choice. Toggling "Show the whole conversation" also scrolls the focused control into view, so on a small phone the toggle no longer ends up below the fold.

Components: dialogue-stepper
Kind: Fix
