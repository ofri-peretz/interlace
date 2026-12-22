---
'@interlace/ui': patch
---

Chart labels stay readable at phone width.

- `TimeSeries` and `Distribution` draw their y labels as 12px text beside the plot. They used to shrink with the chart, to about 5px on a phone.
- Both hide their middle x labels by the width of the chart, not of the window, so a small chart on a wide page no longer crowds them.
- Both always run left to right, also in a right-to-left page, so each date stays under its own point.
- `StrandField` puts its labels beside the strands, one line apart, and keeps them readable when another strand is active.

Components: time-series, distribution
