---
'@interlace/ui': patch
---

Typed answer no longer throws or stalls on input that is not what a phone normally sends. An answer, an accepted answer, an ignore list or a rules object that was not the expected type (a number, null, an object) crashed the match, and a very long answer made the comparison slow because the edit distance grows with the square of its length. A value that is not a string now counts as no answer, an answer is cut to 500 characters, and at most 100 accepted answers, 50 ignored words and 10000 answers are read.

Components: typed-answer
Kind: Fix
