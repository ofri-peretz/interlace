# Intent — pre-push fails on what is wrong, not on how busy the machine is

**Status:** draft · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz` · from a review of
"Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, read 2026-12-08). Its
numbers come from one self-built toy support-desk benchmark (12- and 44-ticket runs, no variance
reported), so this intent cites them as a hypothesis and asks for our own measurement first.

## What is wanted

A push is refused only for a failing check, never because `hook:verify` ran past a wall-clock
timeout that the machine's load, not the change, decided.

## Why now

- The hookset preset gives `hookset-verify` a fixed `timeout: 4m`
  (`burgee/packages/hookset/presets/lefthook/pre-push.yml`, origin/main), and the same suite then
  runs again in CI.
- Load average at 20:50 on 2026-12-08: **33.1** (`uptime`). A hookset-verify timeout appears in
  **23** transcripts in 7 days. Tallies below are `grep -l` over `~/.claude/projects/**/*.jsonl` modified in the 7 days to
  2026-12-08 (4,590 transcripts, subagents included). Each one is a push retried, a suite rerun, and often an
  orphaned suite (the `pgrep -f 'vitest run'` rule in `~/.claude/CLAUDE.md` exists because of it).
- Article: a reviewer at every step cost +89% with no accuracy gain; keep one final check. Here the
  final check is CI, and the local one is a duplicate that can fail for reasons unrelated to code.

## Affected users and systems

burgee hookset presets (shipped to every repo), the repos' `hook:verify` scripts, CI.

## Constraints

Never `--no-verify`; the hooks stay the gate (Ofri's rule). Required CI checks unchanged. The
local gate must still catch a broken typecheck before a push.

## Success criteria

- Timed-out pre-push runs in transcripts: 0 per week, at the same load.
- Median push wall time, measured from lefthook output, drops; CI failure rate on first push does
  not rise (from `ai-sdlc:ci-duration`).

## Open questions

- Which of: a load-aware timeout (scale by `sysctl vm.loadavg`), a fast local tier (typecheck +
  affected tests only, full suite in CI), or a timeout that warns rather than fails? This is a gate
  change; Ofri decides at Design.
