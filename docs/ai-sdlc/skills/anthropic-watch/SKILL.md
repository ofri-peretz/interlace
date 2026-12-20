---
name: anthropic-watch
description: Read what Anthropic published this week (engineering blog, claude.com blog, Claude Code releases and docs) and open one draft PR that adds each new proven practice to EVIDENCE.md and TOKEN-TOOLS.md. Weekly via /schedule.
model: sonnet
disable-model-invocation: true
argument-hint: [days back, default 7]
---

Budget: at most ~20k tokens. One draft PR per run, at most. Read pages with the docs-reader
subagent; only its answer enters this context.

1. Sources, newest first, published in the last `${ARGUMENTS:-7}` days:
   - https://www.anthropic.com/engineering
   - https://claude.com/blog
   - https://claude.dev/blog (compare against `docs/ai-sdlc/claude-dev-alignment.md`)
   - https://github.com/anthropics/claude-code/releases (and its CHANGELOG.md)
   - https://code.claude.com/docs/en/costs and https://code.claude.com/docs/en/best-practices
     (compare against the copy cited in `docs/ai-sdlc/TOKEN-TOOLS.md`; a changed recommendation counts)
2. Keep an item only if it **recommends a practice or tool** a Claude Code user can adopt:
   a new setting, env var, hook event, plugin, loop kind, or method. Skip model launches,
   pricing, policy and customer stories unless they change how we should run.
3. For each kept item, record: the practice, the **measured result quoted as Anthropic states it**
   (or "No measurement"), and its tier from `TOKEN-TOOLS.md`:
   T1 official docs tell you to use it, or Anthropic ships it · T2 named in the engineering blog
   · T3 an Anthropic staff member's own post or talk · Listed in the official marketplace only.
   Never raise a tier from a third party's description of what Anthropic said.
4. Check against `docs/ai-sdlc/EVIDENCE.md` and `docs/ai-sdlc/TOKEN-TOOLS.md`. Already there: skip.
   A tier went up (a T3 tool now in the docs): update that row.
5. Nothing new: say "Nothing new from Anthropic since <date>" and stop.
   New: branch `claude/anthropic-watch-<date>` from origin/main, add the next `E-NN` rows and
   any register rows (status ⬜ until we adopt it), run `npm run ai-sdlc:audit`, commit with a
   `Verified-by:` line, push, and open a **draft** PR. Its body lists each item with its source
   link, its tier, and one line on what adopting it would change here. Never merge it; adopting a
   practice is a human decision (rule 3), measured on our own work before it ships.

## Gotchas

- A third-party summary of what Anthropic said is not a source. Open the Anthropic page itself before you assign a tier.
- claude.dev and claude.com are separate blogs; check both.
