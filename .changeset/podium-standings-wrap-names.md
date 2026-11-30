---
'@interlace/ui': patch
---

Podium and Standings wrap long player names instead of cutting them with an ellipsis. At 320 to 360px a 24-character name with no spaces showed about 12 characters, so two names with the same start looked identical. The names now use `wrap-anywhere` and `min-w-0`, so they break onto a second line with no horizontal overflow. New slots: `podium-rest-name` and `standings-name-text`.

Components: podium, standings
Kind: Fix
