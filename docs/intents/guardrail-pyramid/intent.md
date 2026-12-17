# Intent — every correction becomes a check, so agent PRs can double without doubling slop

**Status:** draft · **Opened:** `2026-12-16` · **Owner:** `@ofri-peretz` · from Ofri, 2026-12-16:
"see our repositories and what we're not using, we need to utilize all the steps following the best
practices", pointing at Lauren Tan's talk
[All Code Is Slop (Except Mine)](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine)
and [shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice).
Sits beside [claude-dev-harness-gaps](../claude-dev-harness-gaps/intent.md) (status line, effort,
spend caps, commit receipt), which this does not repeat.

## What is wanted

The talk's inverted trust pyramid, applied to our repos. Trust architecture and checks first, prose
last. A rule an agent must remember from CLAUDE.md, AUTONOMY.md or a memory file is the weakest
layer, so each one we keep re-teaching moves down into a check whose failure message names the fix.

## Why now

- The pace bands ([pace-cadence](../pace-cadence/intent.md)) ask every segment to double merged
  PRs every 30 days. The talk's team shipped 11,000 agent PRs a month at a ~0.5% revert rate, and
  only after they had built the guardrails. Without those guardrails, doubling the PR count also
  doubles the slop. `pace.mjs` now caps reverts at 5/1000 (feat/pace-revert-band); that cap
  measures slop after it lands, it does not prevent it.
- Measured on 2026-12-16, with [shanraisshan's list](https://github.com/shanraisshan/claude-code-best-practice)
  as the checklist:
  - **Have:** CLAUDE.md under 200 lines in every repo; PostToolUse format; a Stop gate that makes
    the agent run the tests; guard-bash denials; lefthook ratchets in eslint; Claude review in CI;
    vendored Pocock skills (grilling, plan, domain-modeling).
  - **Missing:**
    - **Corrections still live as prose.** The user-level memory index holds ~120 feedback and
      project files, loaded every session. Nothing counts how many of their rules have a check.
    - **No import-boundary checks** in any repo. Package boundaries are enforced only by review.
    - **Release checks don't close the loop.** `real-source-scan.yml` and `fidelity.yml` find false
      positives and false negatives on real code, but nothing opens the fix PR.
    - **Skills have no Gotchas sections.** None of the 8 eslint skills record the failures they
      have already seen.
    - **New worktrees are cold.** A worktree starts with no node_modules, and Sophos scans ~100k
      new files (measured 2026-10-18). No WorktreeCreate hook copies a warm tree.

## Affected users and systems

hookset (burgee) templates; `.claude/` in interlace, eslint, burgee, workshops, subagent-gateway;
`~/.claude` memory (read only, as the source of rules); eslint's `real-source-scan.yml`; every
agent session, through its first-turn context size.

## Constraints

- Zero new dependencies (PRINCIPLES.md). Boundaries use ESLint's own `no-restricted-imports` or one
  of our rules, never dependency-cruiser.
- A check's failure message names the fix (eslint CLAUDE.md).
- A ratchet only shrinks: old occurrences are cleaned before the check turns on, or the check is
  baselined (the talk's "pull the weeds first").
- No formal methods (TLA+/Lean) for now: no flow here has a bug class they would catch that the
  tests miss.

## Success criteria

- `npm run ai-sdlc:audit` gains rows for each missing item above, each seen failing before its fix.
- A "prose rules" count per repo (rules in CLAUDE.md, AGENTS.md and skills with no check that
  enforces them) is printed by the audit and shrinks every 30-day cycle.
- The revert band holds (≤5/1000) while the pace bands are met.

## Out of scope

Formal verification; replacing human review; the claude-dev-harness-gaps items.
