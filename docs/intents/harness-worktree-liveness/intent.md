# Intent — nightly cleanup never removes a worktree a live session is using

> Not from the article: one of the harness failures observed this week, filed alongside.

**Status:** draft · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz`

## What is wanted

`~/.local/bin/weekly-cleanup.sh` keeps any worktree a running or recent Claude session is working
in, whatever that session's shell cwd happens to be.

## Why now

- "Busy" is decided by a process whose cwd is inside the worktree
  (`weekly-cleanup.sh:62` `lsof -a -d cwd`, `:74`). Claude Code resets the shell cwd to the
  session's start folder after every command ("Shell cwd was reset to …", seen throughout this
  session), so a session working in a worktree by absolute path is never "busy".
- The 2026-12-08 run salvaged 10+ worktrees (`~/repos/.worktree-salvage/2026-12-08/`), and a live
  worktree was deleted mid-task this week.

## Affected users and systems

`weekly-cleanup.sh`, `worktree-reap.sh`, every session that follows the "reuse a warm worktree" rule.

## Constraints

Keep the one-night notice and the salvage copy. Cleanup still removes merged, idle worktrees.

## Success criteria

- `weekly-cleanup.sh --self-test` gains a case: a worktree named in a transcript modified in the
  last 24 h is `keep`, proven to fail on today's script.
- Worktrees salvaged while a transcript referencing them changed in the prior 24 h: 0 per week.

## Open questions

- Is a transcript mention the right signal, or should sessions take `git worktree lock` on entry?
