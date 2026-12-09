# Intent — the always-loaded preamble states facts, not rituals and capital-letter boosters

**Status:** draft · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz` · from a review of
"Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, read 2026-12-08). Its
numbers come from one self-built toy support-desk benchmark (12- and 44-ticket runs, no variance
reported), so this intent cites them as a hypothesis and asks for our own measurement first.

## What is wanted

Every session starts with only what the model cannot infer: facts about this machine, the repos
and Ofri's one-door rules. Process scaffolds the current model does on its own ("invoke a skill if
there is a 1% chance", "check skills before any clarifying question") and booster words
(IMPORTANT, MUST, EXTREMELY_IMPORTANT, ABSOLUTELY) are gone or justified by an incident.

## Why now

- Article: removing a "be extra careful" booster cut cost ~11%; dropping over 80% of a system
  prompt showed "no measurable loss" (no method given; weakest claim in the piece).
- SessionStart injects `superpowers/7.0.2/skills/using-superpowers/SKILL.md` (3,192 bytes,
  **10** booster words, `<EXTREMELY_IMPORTANT>` wrapper) in **766** transcripts in 7 days, and the
  ponytail skill (5,199 bytes) as well. Tallies below are `grep -l` over `~/.claude/projects/**/*.jsonl` modified in the 7 days to
  2026-12-08 (4,590 transcripts, subagents included).
- `~/.claude/CLAUDE.md` (5,566 bytes) carries 5 boosters. Three guard an outbound-message
  incident (duplicate reply, 2026-11-29); those have a reason and stay. The rest are style.
- This session's skill listing names 100+ skills, most for other employers' repos (snappy-qe-tools,
  cypress), loaded in an eslint session.

## Affected users and systems

`~/.claude/CLAUDE.md`, `~/.claude/settings.json` enabled plugins, the superpowers and ponytail
plugins, burgee's hookset (which ships Claude settings to every repo).

## Constraints

Keep the safety and one-door rules (AUTONOMY.md, the send-twice check). Plugins scoped by project,
not removed from machines that need them.

## Success criteria

- Booster count in always-loaded text (CLAUDE.md files, SessionStart output) ≤3, each with a
  linked incident; measured by the audit column in `harness-audit-weight`.
- SessionStart-injected bytes in an interlace-ecosystem session halved from today's ~8.4 KB.
- On the A/B task set from `harness-delegation-mandate`: tokens per task drop, pass rate does not.

## Open questions

- Which superpowers skills earn their place when invoked on demand rather than preloaded?
