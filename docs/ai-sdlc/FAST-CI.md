# Fast CI: confidence in five minutes

The AI-native SDLC runs at the speed of its CI. An agent ships as fast as its feedback loop
answers, so every Interlace repo holds the PR check to a time budget. Anything too slow for that
budget runs after merge on a schedule. CD should be fast too, but the CI comes first: it sits on
every change, and CD runs once per release.

We do not lean on longer specs to earn confidence. We raise the certainty of the code itself,
with checks that programs run (lint rules, tests, type checks, audits) and checks that LLMs run
(the Claude review). Each kind of product gets the checks it needs, listed below.

Docs follow the same rule: they grow during the work, not after it. Run `/grill-with-docs` on a
plan; it interviews you and writes each settled term into `GLOSSARY.md`, and each hard trade-off
into a decision record, as you go.

## Terms

We use Google's names, from
[Software Engineering at Google, ch. 23](https://abseil.io/resources/swe-book/html/ch23.html):

- **Presubmit**: the checks that gate a PR. The same idea is the _commit stage_ in Humble and
  Farley's [Continuous Delivery](https://continuousdelivery.com/implementing/patterns/), and the
  _ten-minute build_ in [Fowler's CI article](https://martinfowler.com/articles/continuousIntegration.html).
  Our budget is tighter than those ten minutes.
- **Post-submit**: the checks that run after merge, on a schedule. Google's Takeout team runs
  them every two hours.

Both are defined in [GLOSSARY.md](../../GLOSSARY.md).

## The budget

| Wall clock per app or package | Meaning                                                                                                              |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| ≤ 5 min                       | The target. Every presubmit job runs in parallel. The low end of Humble and Farley's commit stage.                   |
| 5–10 min                      | Over budget. Optimise it, using the ladder below.                                                                    |
| > 10 min                      | Past the ceiling (Beck's ten-minute build). Only allowed with Ofri's written agreement, logged as a decision record. |

The clock runs from the first check starting to the last required check ending (see "How we
measure it"). A monorepo meets the budget per package, through `--affected` runs.

## When a check is over budget

Climb this ladder, and stop at the first rung that brings the check under 5 minutes:

1. **Cache and scope.** Run only what the diff affects (`turbo --affected`, staged files), and
   cache installs and builds.
2. **Parallelise.** Split a job into parallel jobs; shard the test runner (`vitest --shard`).
3. **A faster tool.** Swap in a faster tool that already exists, such as oxlint for the
   syntactic rules ESLint runs.
4. **Build the faster tool.** If no fast tool exists, build one; an agent can do that now. The
   pattern is oxc-based: a lost-pixel-style visual regression check on the oxc engine, for
   example. It ships as its own package, like every Interlace product.
5. **Move it to post-submit.** A check that still doesn't fit leaves the PR and runs on a
   schedule (below).

## Post-submit: scheduled checks that open issues

A check moved off presubmit still has an owner. It runs as a scheduled GitHub workflow, and its
findings flow back as PRs:

1. **Schedule.** The workflow runs every 3 h, every 6 h or daily (`schedule` plus
   `workflow_dispatch`). Stagger the cron times: 04:00–06:00 UTC and Monday 09:00 are crowded.
2. **Issue.** A failure opens a GitHub issue, or comments on the open one for the same check.
   Use the label `post-submit` and include the run link and the first failing line. A pass
   closes the issue.
3. **Scout.** A scout agent watches open `post-submit` issues. For each one it reproduces the
   failure, fixes it, and opens a PR that closes the issue. That PR still has to pass presubmit
   and the Claude review. The scout is a Claude Code
   [routine](https://code.claude.com/docs/en/routines) or the hourly AI-SDLC loop.

The existing model for this is `.github/workflows/integration-health.yml` in eslint.

## Choosing a tool

Paid quota is small, and we want tools we control. In order of preference:

1. An open-source tool that runs in our own CI. Actions minutes are free on public repos.
2. A tool we build. Agents make that affordable now.
3. A paid product. Only with Ofri's agreement, and logged as a decision record.

Hosted visual-regression services and paid security scanners are out of scope for presubmit. The
Claude review spends quota, so it runs once per PR and not once per push.

## Confidence checks by product type

A row is presubmit unless it says post-submit. Checks marked LLM are the Claude review, which
works through `REVIEW.md` and `.sdlc/checklist.yaml`.

### npm package or CLI (burgee packages, ESLint plugins)

| Confidence that…                                  | Check                                                                                       |
| :------------------------------------------------ | :------------------------------------------------------------------------------------------ |
| exports still resolve and the package still loads | `publint` and `attw` on the packed tarball, plus a smoke import of each entry               |
| existing features still work                      | the full unit suite on affected packages                                                    |
| new code is tested                                | a coverage ratchet on changed lines; the mutation score runs post-submit                    |
| it is linted                                      | oxlint, then our ESLint plugins                                                             |
| it is not slower                                  | a benchmark compared against the main baseline, with a control band (post-submit when slow) |
| it adds no vulnerabilities                        | `npm audit --omit=dev` and the secure-coding plugins                                        |
| it is still a drop-in for its incumbent           | the incumbent's own test suite                                                              |
| the change does what the PR says (LLM)            | the Claude review against the checklist                                                     |

### Web app (docs sites, registry, blog)

| Confidence that…                   | Check                                                                                                                                                |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| it is accessible                   | the jsx-a11y and react-a11y lint rules; axe on the changed routes                                                                                    |
| it runs on the browsers we support | a browserslist-driven lint (`eslint-plugin-compat`) and the build target                                                                             |
| it looks right                     | screenshots of the changed routes at 390 px and desktop, attached to the PR; full-site visual regression runs post-submit until a tool fits in 5 min |
| it builds and serves               | the production build, plus a link check on the changed pages                                                                                         |
| prod serves what dev showed        | a smoke run of the built output, not the dev server                                                                                                  |

### Service (serverless, gateways)

| Confidence that…                | Check                                               |
| :------------------------------ | :-------------------------------------------------- |
| the contract holds              | contract tests against the published schema         |
| config and permissions are safe | the serverless security plugins, run on the config  |
| it works deployed               | a post-submit smoke test against the deployed stage |

## How we measure it

`npm run ai-sdlc:ci-duration` measures it, and `.github/workflows/ci-duration.yml` runs it daily
across every repo the AI-SDLC audit lists. For each repo it reads, through `gh api`, the last 20
PR commits that finished, and times each one:

- **The clock** starts when the first check run starts (skipped and cancelled ones excluded; only
  the first attempt of each check counts, so a re-run does not stretch it) and stops when the
  last _required_ check ends. Required means the default branch ruleset's
  `required_status_checks`. A repo with none counts every check run. A check that is not required,
  such as a slow storybook job, can start the clock but never holds it open.
- **The band** is `.sdlc/bands/ci-duration.json`: graded on p90, budget 5 minutes, ceiling 10.
  The report shows p50 and p90 per repo. A human changes the band; the watcher never does.
- **Over 5 minutes** opens one issue per repo (label `post-submit`) whose body is an intent:
  bring that repo's presubmit under budget by the ladder above. Each later run comments on it while
  the repo stays over, and a run back on target closes it.
- **Over 10 minutes** marks the issue a Maintain-stage incident. An agreed exception is a decision
  record, and the check does not read it, so the issue stays open as the reminder.

The clock starts at the first check, not at the push, so queue time before any runner picks the
job up is not counted. Private repos read as "no data" until `AI_SDLC_AUDIT_TOKEN` is set.
`--check` is proven to fail on `scripts/ai-sdlc/fixtures/ci-duration-over-budget.json`
(`npm run ai-sdlc:test`).
