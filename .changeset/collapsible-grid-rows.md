---
'@interlace/ui': patch
---

`CollapsiblePanel` opens and closes by animating a one-row grid track from `0fr` to `1fr` instead of transitioning `height`, so no frame depends on Base UI's measured `--collapsible-panel-height`. The panel's children now sit inside a `data-slot="collapsible-panel-inner"` node (`min-h-0 overflow-hidden`) that clips them while the track runs. A `className` on the panel still lands on the panel; padding you set there now sits outside the clip.

Components: collapsible
Kind: Changed
