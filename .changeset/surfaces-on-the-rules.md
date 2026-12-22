---
'@interlace/ui': patch
---

Weights, shadows and state styles follow the written rules.

- `HeroCosmic`, `Timeline` and `Wordmark` use weight 700. Weight 800 was never part of the type scale.
- `ArticleCard` answers a hover with its border only, without the page-level shadow. `PinDrop`'s pin uses `shadow-sm`.
- `Calendar` and `Checkbox` answer a hover: the selected day, and a box that is neither disabled nor invalid.
- `AlertDialog.Compose` buttons use the same focus ring as every other button.
- `ReadingSettings` and `PullToRefresh` dim disabled controls to 50%, like the rest.

Components: hero-cosmic, timeline, wordmark, article-card, pin-drop, calendar, checkbox, alert-dialog, reading-settings, pull-to-refresh
