---
"@interlace/ui": minor
---

New `AreaChart` and `BarChart` (`@interlace/ui/charts/xy-chart`): HTML axis labels that stay legible at 320px, a crosshair with a floating `ChartTooltip` on hover, the same readout on the keyboard (←/→, Home/End, Escape) through a live region, legend buttons that hide and show each series while the y axis rescales, and geometry that tweens through `useTween`, which does nothing under `prefers-reduced-motion: reduce`. A null point breaks the line instead of diving to zero.

Components: xy-chart, chart-tooltip, use-tween
