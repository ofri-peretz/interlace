# Code review: our numbers next to Anthropic's

Anthropic published how its code review kept up while PRs doubled every 45 days
([Dec 2026](https://claude.dev/blog/our-prs-doubled-every-45-days/), with the review loop in
[Oct 2026](https://claude.dev/blog/solving-code-review-at-anthropic/)). This page holds our numbers
against theirs, from one command, and names where we are behind.

```bash
npm run ai-sdlc:review -- --check          # exit 1 while TOTAL is behind .sdlc/bands/review.json
npm run ai-sdlc:review -- --cache raw.json # first run spends ~50 GraphQL pages; reruns spend none
```

Baseline: 2026-12-13, merged PRs since 2026-06-01, eight `ofri-peretz` repos plus whylikedis.

## The numbers

| Measure                             | Anthropic                                   | Us                                                         | Where we stand            |
| :---------------------------------- | :------------------------------------------ | :--------------------------------------------------------- | :------------------------ |
| Merged PRs doubling time            | 45 days (3,099 → 38,876 a week in 23 weeks) | **44 days** (75 → 1,578 a month; 4,456 merged)             | level                     |
| Waiting for approval, median        | 2 h (claude.ai web)                         | **0.5 h** open → merge; p90 9.7 h                          | ahead                     |
| First push → production, median     | 8 h                                         | not measured                                               | gap: no deploy clock      |
| Reviews to pass, mean               | 1.32                                        | **1.3**; p95 3                                             | level                     |
| First agent review, median          | not published                               | 5.1 min after open                                         | —                         |
| Changes landing with ≤1 human       | 96%; about ⅓ with none                      | 99.3% with no human but the author                         | ahead, but ungated        |
| Reverts per 1,000 (no fix-forwards) | 1.6                                         | 0 reverts; **7.4** escaped per 1,000 counting fix-forwards | behind, not like for like |
| Reviewer recall on real incidents   | about 80%                                   | not measured                                               | gap: no incident set      |
| Agent review on every PR            | yes                                         | 83% of PRs carry a visible review                          | gap, partly measurement   |

**Escaped per 1,000** blames an earlier PR when a later `fix`/`revert` names it in the title, or
next to "regress / broke / introduced / caused". A spot check of 12 hits found about 7 real, so
7.4 is an upper bound. Even at half, it is above 1.6. It is the one band the check fails today.

**Visible review** undercounts: the reviewer posts nothing on a clean diff. Per repo:
eslint 97%, interlace 95%, blog 91%, burgee 73%, serverless 68%, subagent-gateway 28%,
workshops 21%, agents 11%. whylikedis commits to `main`, so no PR reaches a reviewer. blog's review
fails on every bot-opened refresh PR ("Workflow initiated by non-human actor"); eslint skips those.

## Their mechanisms, ours

| Anthropic                                                                            | Ours                                                                               | Status  |
| :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :------ |
| Per-team nested policy files                                                         | `REVIEW.md` + `.sdlc/checklist.yaml` per repo, read from the base branch           | have    |
| Review skips drafts, groups a pattern, important issues only, diff-only later rounds | triggerlist: Important / Nit / Pre-existing, previous-round findings, skips drafts | have    |
| PR Steward fixes conflicts and CI, never approves                                    | `pr-shepherd` scheduled task + Auto-fix                                            | have    |
| Risk classifiers: low risk lands with one human, high risk with two                  | none: every PR auto-merges on green checks                                         | **gap** |
| Always-human paths (billing, user data, auth, credentials, compliance)               | none                                                                               | **gap** |
| Approval re-requested only when intent or shape changes                              | review re-runs on every push                                                       | partial |
| Eval set from outcomes (incidents, reverts, fix-forwards, blocked canaries)          | none                                                                               | **gap** |
| Daily outer loop: outcomes → eval baselines → classifier updates                     | control bands on a schedule (`ci-duration`); this band, not yet scheduled          | partial |

The gaps are planned in the intent `docs/intents/review-outcomes/intent.md` (its own PR, waiting on `spec-accepted`).
