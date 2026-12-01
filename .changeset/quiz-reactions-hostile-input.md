---
'@interlace/ui': patch
---

Quiz scoring and reactions no longer break on forged or malformed state. `scoreAnswer` used a `NaN` or infinite `speedShare` or `maxPoints` and scored `NaN`, which poisoned the standings: it now uses the defaults. `allowReaction` accepted a reaction whose time was `NaN` or infinite without spending any budget, threw on a budget that was not an object or held a non-array entry, and counted `null` or string entries as times: it now refuses a time that is not finite and ignores entries that are not numbers. `tallyReactions` threw on a `null` reaction and returned a kind listed twice as two rows: it skips the null and returns one row per kind.

Components: reactions, quiz-question
Kind: Fix
