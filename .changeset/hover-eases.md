---
'@interlace/ui': patch
---

Hover colors in these components now fade on the fast duration token instead of snapping. Each element that changes its background, text or border color on hover now carries `motion-safe:transition-colors duration-(--duration-fast)`. Users with reduced motion see no change. `RemoteSourceCallout` gets the same fix.

Components: audio-player, citation, claim-card, data-table, metric-table, photo-upload, toc, topbar-menu
