---
'@interlace/ui': patch
---

A forged message can no longer break the word cloud or the ranking for the whole room. A cloud entry that is null, a number or has no text is now left out instead of throwing, and a ranking that is a string, null or array-like is left out instead of throwing in the tally. A NaN or infinite `steps` falls back to 5 sizes instead of giving NaN steps, and `cloudOrder` gives every rank one finite slot for a NaN, negative, fractional or infinite size or `middle`.

Components: word-cloud, ranking
Kind: Fix
