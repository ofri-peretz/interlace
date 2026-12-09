# Intent — the AI-SDLC audit measures harness weight, and the score runs

**Status:** draft · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz` · from a review of
"Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, read 2026-12-08). Its
numbers come from one self-built toy support-desk benchmark (12- and 44-ticket runs, no variance
reported), so this intent cites them as a hypothesis and asks for our own measurement first.

## What is wanted

`npm run ai-sdlc:audit` reports, per repo and for the user scope, what a session pays before it
starts: always-loaded bytes, booster words, per-prompt hook injections, SessionStart bytes. And
`npm run ai-sdlc:score` runs to completion.

## Why now

- `npm run ai-sdlc:score` **crashes** today: `ENOTDIR … scandir '/Users/ofri/.claude/projects/vc.bak'`
  (`scripts/ai-sdlc/scorecard.mjs:72`), a stray file among 222 project dirs. The token-cost view
  the working agreement points to is unavailable.
- `npm run ai-sdlc:audit` gives every ecosystem repo 16/16 (eslint, interlace, burgee, serverless,
  blog, subagent-gateway, workshops, agents). Every column checks that something is present; none
  checks the cost of what is loaded. The audit can only ever reward adding.
- Article: run an audit for these anti-patterns, then an eval before and after. Its own audit
  result (2.23¢ → 1.72¢) is circular (they planted the problems), but the columns are cheap.

## Affected users and systems

`interlace/scripts/ai-sdlc/audit.mjs`, `scorecard.mjs`, the audit band in `.sdlc/bands/`.

## Constraints

Stdlib only, reads origin/main as it does now. New columns are reported, not scored, until a band
is set from a week of data.

## Success criteria

- `npm run ai-sdlc:score` exits 0 with a non-directory entry in `~/.claude/projects`; a test in
  `ai-sdlc.test.mjs` proves it, failing on today's code.
- The audit prints the four weight columns; the intents above use them as their before/after.

## Open questions

- Should a column for auto-compact window (200k today) join them? The article says a budget too
  small leaves work unfinished (41% vs 100% at 6k vs 40k tokens); we have no data either way.
