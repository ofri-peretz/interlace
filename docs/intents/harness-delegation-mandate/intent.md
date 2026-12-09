# Intent — the hand-off to subagents is earned by measurement, not mandated on every prompt

**Status:** draft · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz` · from a review of
"Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, read 2026-12-08). Its
numbers come from one self-built toy support-desk benchmark (12- and 44-ticket runs, no variance
reported), so this intent cites them as a hypothesis and asks for our own measurement first.

## What is wanted

The subagent-gateway hand-off line ("Hand reading to the subagent-gateway workers … Read in this
conversation only the files you are about to change") rides beside a prompt only if an A/B on
our own tasks shows it lowers cost at equal outcome. Otherwise the workers stay available and the
model decides when to delegate.

## Why now

- The article's one delegation number: a mandate to delegate raised cost per ticket from 1.63¢ to
  2.52¢ (~55%) with no accuracy gain. Toy benchmark; plausible direction.
- The line is injected on every prompt (`subagent-gateway/hooks/rules.ts`); it appears in
  **1,152** transcripts in 7 days. Tallies below are `grep -l` over `~/.claude/projects/**/*.jsonl` modified in the 7 days to
  2026-12-08 (4,590 transcripts, subagents included).
- The gateway already ships the switch to test it: `/gateway handoff off` exists "to measure
  whether it earns its tokens" (`subagent-gateway/README.md:110`). No result of that measurement
  is committed in `subagent-gateway/docs` or `evals` (searched 2026-12-08).
- The line forbids reading a file you will not change. In this session it forced a docs-reader
  round trip for one web page, and a review task (read many files, change none) is exactly the case
  it misroutes.

## Affected users and systems

subagent-gateway (hook, README savings claims); every Claude session on this machine.

## Constraints

Do not remove the workers or the savings pane. The README's "kept out" numbers must stay honest:
if the line goes, the claim it supported goes with it.

## Success criteria

- A committed A/B under `subagent-gateway/evals/`: ≥20 real tasks from our repos, line on vs off,
  ≥3 runs each, reporting total tokens (cache reads included), wall time and task pass rate.
- The default follows the result: line off unless "on" is cheaper at an equal pass rate.

## Open questions

- Is a per-task hint ("this looks like a log read: log-reader") cheaper than both always-on and off?
