---
"@interlace/ui": patch
---

Delta reads right in Hebrew and Arabic. Its signed digits are an isolated left-to-right run, so a right-to-left line no longer shows "−65 (−77.4%)" as "65− (77.4%−)", and the gap after the glyph is on its logical end. MetricTable and StatStrip show Delta, so they get the fix too. NetworkGraph's detail panel draws its border on the side that faces the graph in both directions. Left-to-right pages look exactly as before.

Components: delta, network-graph
