---
'@interlace/ui': patch
---

Harden the tally model against hostile room state: a repeated option id is counted once, counts inherited from a prototype are ignored, counts that would overflow the total are capped, and a very large option list no longer overflows the stack.

Components: none
