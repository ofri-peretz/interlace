---
'@interlace/ui': patch
---

Five charts and effects stop getting in the way of what they show.

- `TimeSeries` and `Distribution` name the scale under the plot ("Axis 1,240 to 2,205") instead of printing two bare numbers.
- `DotPlot` dims the legend mark of a series together with its dots.
- `NetworkGraph` draws resting edges one pixel wide at any size.
- `HeroStrand` rests in a 96px band on the section's bottom edge instead of crossing the copy, and keeps its 2px stroke. Give the section at least `pb-24`.
- `StrandField` keeps every strand and label inside its box, and its labels are 12px.
- `Distribution` no longer pushes its last axis label past the right edge on a phone.

Components: time-series, distribution, dot-plot, network-graph, hero-strand
