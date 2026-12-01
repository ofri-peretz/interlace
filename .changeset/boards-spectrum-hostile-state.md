---
'@interlace/ui': patch
---

The Q&A board, the note board and the spectrum no longer crash or give wrong answers on forged room state. The board refuses a question whose text is not a string, keeps a forged time (NaN, Infinity) behind every real question, copes with a missing votes list or an entry that is not a question, changes only the first of two questions sharing an id, and counts only the four real statuses. The note board gives empty columns when notes or moves are not lists, and drops notes with no string id or a non-string text, so two id-less notes no longer merge into one. The spectrum summarises nothing for values that are not a list, falls back to ten bins and the 0 to 100 line for a bin count, `min` or `max` that is not a finite number, caps the bin count at 1000 (a huge one crashed or exhausted memory), and `binOf` returns -1 for a value that is not a number.

Components: question-board, note-board, spectrum
Kind: Fix
