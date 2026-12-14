# Intent — the harness shows its limits, sets effort per task, and caps unattended spend

**Status:** review · **Opened:** `2026-12-13` · **Owner:** `@ofri-peretz` · from the claude.dev
alignment audit ([claude-dev-alignment.md](../../ai-sdlc/claude-dev-alignment.md)), which marks
these four practices missing or partly met across every repo.

## What is wanted

Every repo that hookset installs into has:

1. **C-7, elapsed time and limits:** a `statusLine` that shows the session's elapsed time, its
   context use and its cost, so an agent (and Ofri) sees the budget it is spending
   ([unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/)).
2. **C-13 / D-2, effort per task:** a written effort policy in AI-SDLC.md: start at medium, raise
   effort before adding instructions, and in fan-outs implement at low effort and re-run only the
   failures at high ([spending your effort](https://claude.dev/blog/spending-your-effort/),
   [which model](https://claude.dev/blog/which-claude-model-should-you-build-with/)). Skills
   that fan out (`ai-sdlc-loop`) say which effort each step runs at.
3. **A-1, a spend cap per unattended run:** scheduled tasks and `/loop` runs (pr-shepherd,
   autopilot-night, the night mutation runs) stop at a stated token or dollar cap and report it
   ([agent automations](https://claude.dev/blog/building-effective-agent-automations/)).
4. **V-5, the commit receipt everywhere:** the `Verified-by:` commit-msg station that burgee,
   serverless and eslint run is installed by hookset into interlace, workshops, subagent-gateway
   and whylikedis too ([verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)).

## Why now

`npm run ai-sdlc:audit` on 2026-12-13 passes the presence checks everywhere, but the hand audit in
claude-dev-alignment.md found: no `statusLine` in any repo's `.claude/settings.json`; no effort
policy in any CLAUDE.md, AGENTS.md or AI-SDLC.md; no cap on any scheduled run; and the `Verified-by:`
receipt enforced at commit-msg in 3 of 8 repos. The user-level measurement of 2026-11-29 (one
session burned ~12 of 20 weekly quota points) is the cost these would have shown earlier.

## Affected users and systems

hookset (burgee) templates and its installer; `.claude/settings.json` in interlace, burgee, eslint,
workshops, subagent-gateway, serverless, agents, whylikedis; `docs/ai-sdlc/AI-SDLC.md`; the
`ai-sdlc-loop` skill; the scheduled tasks that run unattended.

## Constraints

- No change to `~/.claude` settings: everything ships through the repos.
- No per-tool-call work: the status line and the cap must not add a hook on every tool call (C-3).
- A cap stops a run and reports it; it never deletes or reverts work.
- Zero new dependencies (PRINCIPLES.md).

## Success criteria

- `npm run ai-sdlc:audit` gains rows for `statusLine`, `effort policy` and `commit receipt`, and
  every repo above passes them; each row was seen failing before the fix.
- A scheduled run given a cap of a few thousand tokens stops and reports `cap reached` in its log.
- The burgee evals show no rise in cost per task after the change (C-1: run before and after).

## Open questions

- Which unit does the cap use: tokens, dollars, or wall-clock minutes? Default: tokens.
- Does the agents repo, which has no hookset hooks today, get hookset in the same change or its own?
