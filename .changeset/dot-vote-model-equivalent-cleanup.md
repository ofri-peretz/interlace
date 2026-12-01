---
'@interlace/ui': patch
---

The dot vote model drops three redundant checks (a `typeof` test beside `Number.isFinite`, a `left <= 0` break, and an explicit tie-break map beside a stable sort), so no mutant survives them. Behaviour is unchanged: dots are cleaned and ranked as before, and ties keep the ideas' own order.

Components: dot-vote
Kind: Test
