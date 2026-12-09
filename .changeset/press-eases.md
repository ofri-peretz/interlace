---
'@interlace/ui': patch
---

The 0.97 press in these components now eases in and out instead of snapping. Tailwind 4 compiles `scale-*` to the CSS `scale` property, so a `transition-[…,transform]` or `transition-colors` never animated it. Each pressable element now lists `scale` in its transition, on the fast duration token. Users with reduced motion see no change. Copy the updated class string into your version to get the same feel.

Components: alert-dialog, answer-pad, banner, choropleth-map, code-block, data-table, dialogue, dialogue-stepper, dot-plot, flip-card, guess-reveal, multi-step-form, network-graph, order-game, pin-drop, pull-to-refresh, quadrant, quiz-question, ranking, reading-settings, recall-card, scroller, seat-chart, share-chart
