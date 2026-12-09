# Intent — a session is told about its own PRs, not every open PR Ofri has

**Status:** draft · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz` · from a review of
"Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, read 2026-12-08). Its
numbers come from one self-built toy support-desk benchmark (12- and 44-ticket runs, no variance
reported), so this intent cites them as a hypothesis and asks for our own measurement first.

## What is wanted

The `pr-state.sh` hooks (5 on SessionStart, 5 on every UserPromptSubmit) report only PRs whose
head branch is the session's branch or one it pushed. Other PRs stay with the `pr-shepherd` task.

## Why now

- This session (an eslint review task) opened with alerts on four burgee PRs it does not own
  (#2025, #2030, #2043, #2052), plus the instruction to leave them alone. The note costs tokens to
  read and then tokens to ignore, on every turn it is re-read.
- "Failed checks or branch behind (pr-state" appears in **564** transcripts in 7 days and
  "Leave other sessions" in **563**. Tallies below are `grep -l` over `~/.claude/projects/**/*.jsonl` modified in the 7 days to
  2026-12-08 (4,590 transcripts, subagents included).
- Article: guidance the model did not need is a fixed cost with no gain; this one also pulls
  attention toward off-task work.
- The hooks are fast (0.14–0.19 s each, measured 2026-12-08 at load 33), so this is about content,
  not latency.

## Affected users and systems

`~/.claude/hooks/pr-state.sh`, `~/.claude/settings.json`; the pr-shepherd scheduled task keeps the
global view.

## Constraints

A session that owns a red PR must still hear about it on its next prompt.

## Success criteria

- A test in the hook (like `no-reask.mjs`'s self-test) proving: a PR on another branch is not
  reported; the session's own failing PR is.
- Share of transcripts carrying a pr-state note for a PR on another branch: 0 in the week after.

## Open questions

- Should SessionStart keep one summary line ("4 other PRs need attention; pr-shepherd has them")?
