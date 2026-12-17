# Spec — guardrail pyramid

Intent: [intent.md](./intent.md).

## Design

**Chosen:** each gap is one audit row in `scripts/ai-sdlc/audit.mjs`, red first, fixed through
hookset so every repo gets the same fix.

**Rejected:** a one-off cleanup per repo. It drifts back, because nothing fails when it does.

## Steps

1. **Correction ledger.**
   - Files: `scripts/ai-sdlc/audit.mjs`, `docs/ai-sdlc/corrections.md`.
   - Add a `corrections` row. It reads `docs/ai-sdlc/corrections.md`: one line per rule we
     re-taught an agent, naming the check that now enforces it, or `none`.
   - Seed the ledger from the memory feedback files, the rules in AUTONOMY.md, and review threads
     that recur.
   - The row fails while any line says `none`. To allow the gap to shrink one cycle at a time, the
     ledger starts baselined at today's count.
   - **Proof:** `node scripts/ai-sdlc/audit.mjs --only corrections` exits 1 today (no ledger),
     and 0 once the baseline is written.
2. **Import boundaries.**
   - Files: the hookset eslint preset, plus each repo's `eslint.config`.
   - Use `no-restricted-imports` patterns: an app may not import another app's `src`; a package may
     not import a sibling package's internals, only its entry point.
   - Turn the check on in each repo only after that repo's existing violations are fixed.
   - **Proof:** an audit row `boundaries` is red today, because no repo has the patterns.
3. **Close the release loop.**
   - File: `real-source-scan.yml` in eslint.
   - When the scan finds a new false positive or false negative on a released version, it opens an
     issue labelled `intent`. The `ai-sdlc-loop` turns that issue into a fix PR.
   - **Proof:** a fixture scan with one injected false positive opens exactly one issue (dry-run
     flag).
4. **Gotchas in every skill.**
   - Files: each `SKILL.md` that hookset vendors.
   - Each skill gains a `## Gotchas` section, seeded from the failures recorded in memory.
   - An audit row `skill-gotchas` fails on any skill without the section.
   - **Proof:** that row is red today: 0 of the 8 eslint skills have the section.
5. **Warm worktrees.**
   - File: a hookset `WorktreeCreate` hook.
   - The hook copies `node_modules` from the main checkout with `cp -c -R`: an APFS clone, and
     never a symlink.
   - **Proof:** an audit row `worktree-warm` is red today. Time to the first passing test in a new
     worktree drops (measure it before and after).

## Rejected alternatives

- A one-off cleanup per repo: it drifts back because nothing fails.
- dependency-cruiser for boundaries: a new dependency (PRINCIPLES.md).
- TLA+/Lean: no flow here has a bug class they catch that tests miss.

## Checks

The new audit rows and their red runs, recorded in the PR for each step. The revert band
(`revertsPer1000Max: 5` in `.sdlc/bands/pace.json`) is the outcome check that tells us whether the
guardrails work.

## Open decisions

- **Steps 1 and 4 together, first?** Default: yes. They are the talk's core loop and cost the
  least.
- **Order of the other steps?** Default: boundaries (2) before the release loop (3), because
  boundary violations are weeds that agents copy.
