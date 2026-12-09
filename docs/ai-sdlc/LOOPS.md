# Running the AI-SDLC as an autonomous loop

How a request like "create intents, design plans, then execute" runs to the end without
anyone typing "continue". [AI-SDLC.md](AI-SDLC.md) defines the stages. This page says which
loop runs each one and what stops it. Evidence IDs point to [EVIDENCE.md](EVIDENCE.md).

## The rule underneath: a program decides, Claude acts

Anything a program can check is a program, not prose for Claude to read: the stage an
intent is in, whether a gate is open, whether the work is done. Prose costs context on every
turn and can be misread; an exit code cannot ([E-20](EVIDENCE.md#e-20), [E-25](EVIDENCE.md#e-25)).

`scripts/ai-sdlc/next.mjs` is that program. It reads the intents and prints the next step of
each, and who takes it. Exit 1 means an agent has work; exit 0 means nothing is left for an
agent: everything is done or waiting on a human.

```bash
node scripts/ai-sdlc/next.mjs <repo> <slug>…   # only the intents this request created
```

## Which loop runs which stage

Claude Code ships four kinds of loop ([E-31](EVIDENCE.md#e-31)). Each stage uses the
simplest one that works ([E-27](EVIDENCE.md#e-27)).

| Stage               | Loop                                          | Stops when                                                   | Who            |
| :------------------ | :-------------------------------------------- | :----------------------------------------------------------- | :------------- |
| 1 Plan, `intent.md` | turn-based                                    | every section filled, `Status: review`                       | agent          |
| 2 Design, `spec.md` | turn-based                                    | the spec names its `**Check:**`                              | agent          |
| Design→Build gate   | none: a human                                 | `Status: approved`                                           | human (rule 3) |
| 3 Build + 4 Test    | goal-based: `/goal`                           | the spec's check exits 0, a fresh-context reviewer passed it | agent          |
| 5 Deploy gate       | none: a human                                 | the PR merges                                                | human (rule 3) |
| 6 Maintain          | time-based or proactive: `/loop`, `/schedule` | a control band breaches → a new `intent.md`                  | routine        |

The whole request is one goal-based loop:
`/goal node scripts/ai-sdlc/next.mjs <repo> <slugs> exits 0`. Each time Claude tries to stop,
the condition is checked. While agent work remains, it keeps going. It ends at a human gate
or when everything has shipped, and says which.

## Practices every loop follows

1. **A deterministic stop condition, decided before the work starts.** Tests pass, a score
   clears a threshold, `next.mjs` exits 0. Vague done-criteria stop too early or run too long
   ([E-31](EVIDENCE.md#e-31)). The spec names its check first, and the generator and the
   evaluator agree on it before any code exists: the sprint contract ([E-9](EVIDENCE.md#e-9)).
2. **Bound every loop.** A turn limit ("stop after 5 tries"), a timeout on every hook and
   check, and a stated end: the PR merges, the queue empties ([E-31](EVIDENCE.md#e-31)). A
   loop that cannot end is a bug.
3. **The builder never grades its own work.** A separate reviewer with fresh context checks
   the result. Agents praise their own output, and a standalone evaluator is far easier to make
   skeptical ([E-9](EVIDENCE.md#e-9)).
4. **Resume from files, not memory.** Commit each step with a progress note. A new session
   reads the git log and the intent, then continues ([E-15](EVIDENCE.md#e-15), rule 1).
5. **One unit of work at a time.** One intent, one feature per pass. Attempts to one-shot
   everything run out of context mid-feature ([E-15](EVIDENCE.md#e-15)).
6. **Humans monitor and step in, not approve every action.** Approval stays only where an
   action cannot be undone: the two gates, publishing, money ([E-32](EVIDENCE.md#e-32), [E-8](EVIDENCE.md#e-8)).
7. **The cheapest model that does the job.** Reading, searching and routine runs go to
   Haiku or Sonnet workers. Only their summary enters the main context ([E-31](EVIDENCE.md#e-31), [E-20](EVIDENCE.md#e-20)).
8. **No routine faster than what it watches changes.** Wake on events (a notification, a
   finished run). Poll only what cannot notify, at its own pace ([E-31](EVIDENCE.md#e-31)).
9. **Pilot before fan-out.** Run a slice first. A large workflow can spawn hundreds of agents
   ([E-31](EVIDENCE.md#e-31)).
10. **Every harness part is an assumption about the model.** Remove parts one at a time and
    keep only what holds results up ([E-9](EVIDENCE.md#e-9)). The false-alarm rate of each hook
    is how we tell.
11. **When a result misses the bar, fix the system, not only the instance.** A new check, a
    skill, or a hook, so the next loop cannot repeat it (rule 4, [E-31](EVIDENCE.md#e-31)).

## Loops stay inside the quota

Cost is steps × context size: every step re-sends the whole conversation. A loop multiplies
both, so a careless one burns a week's quota in a day. Measured 2026-11-29: one 1M-context
session and its subagents spent ~12 of 20 weekly-quota points, 96% of it re-reading its own
history. Multi-agent runs use ~15× the tokens of chat ([E-26](EVIDENCE.md#e-26)).

1. **A fresh context per unit of work.** The loop's state lives in files (practice 4), so each
   intent or task starts in a new session or after `/clear`, never on top of the last one's
   history.
2. **Compact at 200K, never later.** `CLAUDE_CODE_AUTO_COMPACT_WINDOW` caps it on every
   machine. A loop that needs more context hands off through a file instead of raising the cap.
3. **Pick the model when the session starts, never mid-loop.** The prompt cache is per model:
   a switch makes the next turn pay full price for the whole context. Choose per job instead:
   subagents and routines name their own model (practice 7); the main loop keeps one.
4. **Subagents return a capped summary and stop.** Ask for at most ~500 words and return once
   answered; only the summary enters the main context ([E-20](EVIDENCE.md#e-20)). A subagent past
   ~150K context is doing the main loop's job.
5. **Cap the fan-out.** At most ~10 agents per workflow and 2 local install/test jobs at once,
   after the pilot (practice 9) shows what one costs.
6. **Wake on events, not to keep the cache warm.** A cache read costs a tenth of a fresh one
   ([E-28](EVIDENCE.md#e-28)), but an idle wake-up is still a full step. Heartbeats run 20–30 min
   apart when an event is the real signal.
7. **A budget is a check, not a sentence.** Hooks enforce it (`subagent-gateway` warns before
   the compact threshold; `guard-bash` blocks polling loops), and `npm run ai-sdlc:score`
   measures context per repo. A budget written only here gets skipped.
8. **A tool earns its context.** Each MCP server, plugin and proxy we run is in
   [TOKEN-TOOLS.md](TOKEN-TOOLS.md) with its measurement and its Anthropic endorsement tier.
   One without either is removed.

## Hooks and checks never stall a loop

A loop is only as fast as its slowest gate, and a gate that hangs ends the loop knowing
nothing. Measured on burgee's pre-push, 2026-11-26: 6+ min before, 73 s after. All of these
ship in `hookset` presets, so a repo gets them by adopting hookset.

1. **Every hook has a time limit.** Git hook steps carry `timeout:` (30 s to 5 min). Claude
   Code hooks carry `timeout` (10 to 30 s). A stuck step is killed and fails; it never hangs.
2. **Stop at the first failure.** Pre-push is `piped: true`, so the first red step ends the
   push and says why, instead of running the rest.
3. **Check what changed, not everything.** Pre-push type-checks and tests only the packages a
   push touches (`turbo --affected`, `vitest --changed`). CI still runs the whole battery on the
   PR. A change to hook or CI config reruns every lock that reads it
   (`forceRerunTriggers`), because `--changed` follows imports and those locks read text.
4. **One process, not hundreds.** Every process start and new file costs time under an
   endpoint scanner. Batch work in-process (esbuild's `buildSync`, output kept in memory)
   instead of one CLI call per item.
5. **A hook judges only what its session did.** `verify-before-stop` tracks the files this
   session wrote, so another session's edits never send this one's turn back.
6. **Wake on events; never hand-roll a polling loop.** `guard-bash` blocks `until …; sleep`
   loops. Use `gh pr checks --watch`, a background command that exits on the condition, or
   `/loop` with a long fallback heartbeat.
7. **Count false alarms.** A hook that blocks wrongly costs a turn every time. Each block is
   a data point for the harness-simplification rule above. [HOOKS.md](HOOKS.md) lists every hook with
   its blocks, timeouts and errors, and the Anthropic rule it follows.

## Install

The loop skills live here and are installed for every repo on a machine:

```bash
npm run ai-sdlc:install           # copies docs/ai-sdlc/skills/* to ~/.claude/skills
npm run ai-sdlc:install -- --check   # exit 1 when a user copy has drifted from this repo
```

A repo needs nothing more to run the loop. Intents go in its `.sdlc/intents/`, from its own
`_template` or from [templates/](templates/). The spec template carries the `**Check:**` line
the Build stage runs on.

## Scheduled loops (Stage 6 and recurring work)

Start with `/loop` in a session to find what works. Promote it to a desktop scheduled task
when it must survive a restart. Promote it to a `/schedule` routine when it must run with the
laptop closed ([E-31](EVIDENCE.md#e-31)). Our recurring recipes are skills in
[skills/](skills/), installed to `~/.claude/skills`, so a routine's prompt is one line: "use the `morning-briefing` skill".

| Skill              | Cadence        | Does                                                                                                                       |
| :----------------- | :------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `morning-briefing` | weekdays 07:00 | Red main CI, PRs that need a human, new issues. Read-only                                                                  |
| `pr-review`        | on PR events   | One fresh-context first-pass review per PR head. Never approves or merges                                                  |
| `docs-drift`       | weekly         | Docs the code contradicts → a draft PR on `claude/`                                                                        |
| `harness-audit`    | quarterly      | A repo's pre-work cost (instructions, hooks, skills, pre-push) → one draft intent per breach                             |
| `anthropic-watch`  | weekly, Monday | New Anthropic practices and tools → new [EVIDENCE.md](EVIDENCE.md) and [TOKEN-TOOLS.md](TOKEN-TOOLS.md) rows in a draft PR |
