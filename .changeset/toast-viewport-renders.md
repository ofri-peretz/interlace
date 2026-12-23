---
'@interlace/ui': patch
---

Toasts fired by `ToastTrigger` now appear. `<ToastViewport />` with no children renders every dispatched toast with its tone icon, title, description and close button; before, nothing in the package rendered them. Viewports that pass their own children are unchanged.

Components: toast
