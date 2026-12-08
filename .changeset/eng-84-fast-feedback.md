---
"@interlace/ui": patch
---

Hover feedback now answers in 150 ms (`--duration-base`): the ArticleCard border, shadow and
image zoom were 250–400 ms, and the UnderlineLink underline 400 ms. Feedback a reader triggers
many times a session should never feel slow (ENG-84).

Components: article-card, underline-link
Kind: Fix
