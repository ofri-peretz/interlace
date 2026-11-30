---
'@interlace/ui': patch
---

Debate corners, check-in, exit ticket, rating, quadrant and the other one-answer activities refuse a move from a player whose id is over 64 characters or `__proto__`. The room accepts any id, but every reader drops those, so the answer was accepted, shown for a moment and then lost on the next read. The move is now refused up front, as the Q&A board, reactions, hands and spectrum already do.

Components: debate-corners, check-in, exit-ticket, rating, quadrant, live-room
Kind: Fix
