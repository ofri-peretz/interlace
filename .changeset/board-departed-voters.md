---
'@interlace/ui': patch
---

A Q&A board no longer locks up when the votes on a question come from phones that left. A phone that rejoins gets a new player id, so the votes of the old id stay on a question that is still shown (nothing reads them: `readBoard` hides them) and over a long session a popular question's vote list filled the room's size limit, after which every ask, vote and host move was refused as `full`. When dropping dismissed questions and the questions of players who left still leaves the board over the limit, it now also drops the votes of players no longer in the room. Nothing is dropped while the board fits.

Components: question-board
Kind: Fix
