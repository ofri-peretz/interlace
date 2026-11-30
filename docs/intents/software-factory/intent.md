# Intent — Interlace runs as a software factory: agents carry each change from intent to verified release, humans write specs and read scores

**Status:** draft · **Opened:** `2026-11-29` · **Owner:** `@ofri-peretz`

> Opened from a comparison of StrongDM's software factory, Factory.ai, Anthropic's
> long-running-agent harness guidance ([E-9](../../ai-sdlc/EVIDENCE.md#e-9),
> [E-15](../../ai-sdlc/EVIDENCE.md#e-15)) and GitHub Agentic Workflows against
> [AI-SDLC.md](../../ai-sdlc/AI-SDLC.md) and `PRINCIPLES.md` (one level above this repo). This is
> the umbrella; each gap below is its own intent.

---

## What is wanted

A change moves from signal to a verified public release with two human touches, both already in
the working agreement: accepting a spec at Design→Build, and accepting a release at Deploy.
Between them an agent writes the code, scenarios it cannot see score it, the evidence is kept
so anyone can replay it, and the published package is checked from the registry. Humans read
scores, not diffs.

## Why now

The six stages, the intent and spec files, the `ai-sdlc-loop` skill, lock tests, lefthook, a
fresh-context reviewer, control bands that write intents and scheduled maintenance tasks are in
place. What is missing is the part that lets a human stop reading the diff. Every check today is
visible to the agent that writes the change; intents are opened by a person or a band breach,
never from outside signals; verification evidence expires with CI logs; the scorecard measures
token cost and velocity but not lead time, rework or escaped defects; and the Deploy stage ends at
`release.yml` green, not at "a user can install it".

## The five gaps, ranked by leverage

| #   | Gap                                    | Intent                                               | Metric                                                                     |
| :-- | :------------------------------------- | :--------------------------------------------------- | :------------------------------------------------------------------------- |
| 1   | Holdout scenarios + satisfaction score | burgee `.sdlc/intents/holdout-scenarios/`            | share of merged PRs at or above threshold; holdout-found defects / 100 PRs |
| 2   | Automated intake                       | [`automated-intake/`](../automated-intake/intent.md) | % of intents not opened by a human; median signal → intent time            |
| 3   | Per-change evidence bundle             | burgee `.sdlc/intents/evidence-bundle/`              | % of merged PRs that replay                                                |
| 4   | Factory metrics in the scorecard       | [`factory-metrics/`](../factory-metrics/intent.md)   | each metric has a command and a ratchet                                    |
| 5   | Post-publish verification              | burgee `.sdlc/intents/post-publish-smoke/`           | % of releases smoke-tested within 24 h; escaped defects                    |

Mechanisms that ship as packages (1, 3, 5) live in burgee. The scheduled task (2) and the
scorecard (4) live here, beside `docs/ai-sdlc/`.

## Affected users and systems

Every repo the audit covers (`npm run ai-sdlc:audit`): eslint, burgee, interlace, serverless,
agents, blog. `docs/ai-sdlc/AI-SDLC.md` and `STAGES.md` gain a section per gap once each ships.

## Constraints

- Packages, never a hosted orchestration service (PRINCIPLES rule 1).
- No new dependencies (rule 2).
- No new "factory" repository; each mechanism lives in an existing family repo (rule 10).
- No public "dark factory" or "lights-out" claim until the factory metrics publish numbers that
  back it (rule 4).
- `chore(release)` PRs and npm publishing stay human; nothing here enables auto-merge on them.
- The two human gates stay: the agent that wrote the code does not approve it.

## Success criteria

- All five gap intents reach `shipped`, each with its own criteria met.
- For 28 consecutive days, `npm run ai-sdlc:score` reports for every audited repo: lead time from
  intent to public, human minutes per merged change, rework rate, escaped defects, tokens per
  shipped intent, holdout satisfaction and replay rate, each with a ratchet that has not regressed.
- At least one intent in that window went from an automated signal to a published release with
  human input only at the two gates, and its evidence bundle replays.

## Open questions

- How are human minutes measured without a time tracker: session-log time with the user typing,
  PR review timestamps, or both?
- Does "verified release" require the holdout score at threshold for every PR in the release, or
  only for the release commit?
