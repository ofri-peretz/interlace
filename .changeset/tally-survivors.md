---
'@interlace/ui': patch
---

The tally model's count clamp and leader check are written so each condition is tested on its own. Behaviour is unchanged: a fractional or zero count is still no vote, tied leaders are all marked leading, and an empty room has no leader.

Components: tally-bars, poll, prediction, quiz-question, type-answer
Kind: Test
