# Hooks: what runs, why, and what it cost

Every hook here is checked against Anthropic's guidance and against what it did on this machine.
A hook that blocks wrongly, times out or errors costs a turn or a wait every time, so the numbers
below decide whether a hook stays ([LOOPS.md practice 10](LOOPS.md#practices-every-loop-follows)).

## Anthropic's rules for hooks

| Rule                                                                                                                       | Source                                                                                                                                                                                                                                                                  |
| :------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A hook is for a rule with no exceptions. A preference goes in CLAUDE.md; "at forty of them, most are probably preferences" | [best-practices: enforce the rules that can't have exceptions](https://code.claude.com/docs/en/best-practices#enforce-the-rules-that-cant-have-exceptions), [choose who a rule applies to](https://code.claude.com/docs/en/best-practices#choose-who-a-rule-applies-to) |
| Prefer `command` hooks: prompt and agent hooks are model calls, not deterministic                                          | [best-practices: enforce steps with hooks](https://code.claude.com/docs/en/best-practices#enforce-steps-with-hooks), [hooks-guide: agent-based hooks](https://code.claude.com/docs/en/hooks-guide#agent-based-hooks)                                                    |
| Block with exit 2 and a reason on stderr; pick one output style per hook                                                   | [hooks-guide: hook output](https://code.claude.com/docs/en/hooks-guide#hook-output), [structured JSON output](https://code.claude.com/docs/en/hooks-guide#structured-json-output)                                                                                       |
| A Stop hook that blocks must let the turn end: check `stop_hook_active`; Claude Code caps consecutive Stop blocks          | [best-practices: enforce the check with a Stop hook](https://code.claude.com/docs/en/best-practices#enforce-the-check-with-a-stop-hook), [hooks: Stop input](https://code.claude.com/docs/en/hooks#stop-input)                                                          |
| Format after edits with a `PostToolUse` hook on `Edit\|Write`                                                              | [hooks-guide: auto-format code after edits](https://code.claude.com/docs/en/hooks-guide#auto-format-code-after-edits)                                                                                                                                                   |
| Narrow with `matcher` and `if`; `if` is best-effort, so a hard allow or deny belongs in permissions                        | [hooks-guide: filter hooks with matchers](https://code.claude.com/docs/en/hooks-guide#filter-hooks-with-matchers), [the if field](https://code.claude.com/docs/en/hooks-guide#filter-by-tool-name-and-arguments-with-the-if-field)                                      |
| Hooks can trim tool output before it enters context                                                                        | [costs: offload processing to hooks and skills](https://code.claude.com/docs/en/costs#offload-processing-to-hooks-and-skills)                                                                                                                                           |
| A hook's stdout can enter context: keep it short                                                                           | [hooks-guide: re-inject context after compaction](https://code.claude.com/docs/en/hooks-guide#re-inject-context-after-compaction)                                                                                                                                       |
| Every hook has a timeout (command default 600 s); an `async` hook cannot block                                             | [hooks: common fields](https://code.claude.com/docs/en/hooks#common-fields), [run hooks in the background](https://code.claude.com/docs/en/hooks#run-hooks-in-the-background)                                                                                           |
| Quote `"$CLAUDE_PROJECT_DIR"` in hook commands                                                                             | [hooks-guide: block edits to protected files](https://code.claude.com/docs/en/hooks-guide#block-edits-to-protected-files)                                                                                                                                               |

## Interlace's Claude Code hooks

From [.claude/settings.json](../../.claude/settings.json), generated by `hookset init --claude`
(burgee `packages/hookset`). Measured over every transcript on this machine, 14 days to
2026-11-29 ([tally](benchmarks/2026-11-29-token-tools/hook-tally/)).

| Hook                 | Event and matcher                                         | Timeout | Enforces                                                                               | 14 days                                                     | Verdict                                                                                                                                               |
| :------------------- | :-------------------------------------------------------- | :------ | :------------------------------------------------------------------------------------- | :---------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guard-bash`         | PreToolUse `Bash`, `Edit\|Write\|MultiEdit\|NotebookEdit` | 10 s    | No `--no-verify`, no hook-path changes, no polling loops, no edits to generated files  | No timeout or error recorded                                | ✅ keep: each is a zero-exception rule                                                                                                                |
| `stop-after-3`       | PostToolUse(+Failure) `Bash`                              | 10 s    | End the turn after 3 failed test runs (a bounded loop)                                 | No timeout or error recorded                                | ✅ keep                                                                                                                                               |
| `verify-before-stop` | Stop; PreToolUse and PostToolUse `Bash` feed it           | 30 s    | No "done" while this session's uncommitted code differs from its last passing test run | 38 Stop runs: 35 blocks, **3 timeouts at 30 s**, p50 30.5 s | ⚠️ keep, fix: one block was a false positive on `.claude/settings.local.json.tmp.*`; p50 30.5 s means the blocking runs themselves sit at the timeout |
| `worktree-sweep`     | SessionStart                                              | 30 s    | Daily `hookset worktrees --prune`                                                      | No timeout or error recorded                                | ✅ keep                                                                                                                                               |
| `codegraph`          | SessionStart                                              | 30 s    | Background index for the CodeGraph MCP                                                 | —                                                           | ❌ drop with CodeGraph ([TOKEN-TOOLS.md](TOKEN-TOOLS.md))                                                                                             |
| _(none)_             | PostToolUse `Edit\|Write`                                 | —       | Format after edits, Anthropic's canonical example                                      | —                                                           | ⬜ gap: prettier drift is caught only at commit                                                                                                       |

A transcript records a hook only when it times out, errors, blocks with exit 2, or prints
context. A silent pass and a JSON `permissionDecision` denial leave no record, so "no timeout or
error recorded" is the strongest claim the tally supports for `guard-bash` and the others.

The `PreToolUse` registration of `verify-before-stop` is deliberate: it snapshots the files a
Bash call may change, so `PostToolUse` can tell this session's writes from another session's.

## Git hooks (lefthook)

| Stage      | Runs                                                                                                                   | Bound                     |
| :--------- | :--------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| commit-msg | commitlint                                                                                                             | preset timeout            |
| pre-commit | oxlint on staged files only                                                                                            | preset timeout            |
| pre-push   | `hook:verify` (turbo typecheck, build **`--affected`** against `origin/main`; the tests run in CI behind the required `test (lock + unit)`), guidance, test integrity, intents | `piped`, 2–5 min per step |

Pre-push used to run the whole turbo battery on every push, against
[LOOPS.md](LOOPS.md#hooks-and-checks-never-stall-a-loop) practice 3. On this branch it now runs 4
tasks instead of every package's. CI still runs everything on the PR.

## Found in user-level and plugin hooks

These are not interlace's, but every interlace session pays for them:

- **`rtk hook claude` (PreToolUse `Bash`) failed 31,148 of its 31,799 recorded runs** with
  `rtk: command not found`: the hook shell's PATH lacks `/opt/homebrew/bin`. The output-trimming
  row in [TOKEN-TOOLS.md](TOKEN-TOOLS.md) was not in effect for those calls. Fix: an absolute path
  in `~/.claude/settings.json`. Fixed 2026-11-29: `/opt/homebrew/bin/rtk hook claude`, timeout 10 s.
- **Occasional timeouts** over 14 days: `worktree-cap.py` 83, a second user-level Bash hook (no
  timeout set, so the 600 s default) ~108, ponytail's UserPromptSubmit tracker 56, `mode-contract.mjs`
  13, `session-path.sh` 13, `autopilot-resume.mjs` 11. A transcript records a hook only when it
  fails, blocks or prints, so these are counts, not rates. Each runs in 0.03–0.05 s in isolation;
  the timeouts track machine load (load average 80–100 under the endpoint scanner).

## Re-measure

```bash
node docs/ai-sdlc/benchmarks/2026-11-29-token-tools/hook-tally/tally.mjs 14 > /tmp/hooks.json
```
