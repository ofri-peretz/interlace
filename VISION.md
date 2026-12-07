# Vision and key results

Status: **proposed** (2026-12-06). It becomes the vision when Ofri merges this file. Targets
change only by a reviewed edit here, never by the job that measures them.

## The vision

> A framework that everyone extends with AI agents, that beats every incumbent it replaces,
> and that moves faster than any of them.

That is the message in the ecosystem's `PRINCIPLES.md`, which is not in any repo yet. Each
of its 14 rules makes one of those three clauses true and provable. What we build is
**packages that run inside someone else's process, cost nothing per user, and are installed
by the ecosystem rather than operated by us.** How we work is [AI-SDLC](docs/ai-sdlc/AI-SDLC.md).

## Key results

Each key result has a baseline, a target, and one command or table that measures it. A key
result with no instrument says so. Building that instrument is the first piece of work for it.
Target date for all: **2027-03-31**.

### 1. Everyone extends it with AI agents

| Key result                                                                             | Baseline (2026-12-06)                                                        | Target                        | Measured by                                                                |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------- |
| Every repo meets every AI-SDLC stage                                                   | Checks passed: 7 repos at 13, agents 10, burgee 12, impact-ingest 0, lanai 0 | Every repo passes every check | `npm run ai-sdlc:audit` → `.sdlc/bands/ai-sdlc-audit.json`                 |
| Someone outside the project ships a plugin an agent wrote, through the documented path | 0                                                                            | 3                             | No instrument yet: count merged PRs from outside authors that add a plugin |

### 2. It beats every incumbent it replaces

| Key result                                                                            | Baseline                                                                   | Target                                                                | Measured by                                                             |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Each drop-in package passes the incumbent's own test suite, and says so in its README | Not measured centrally                                                     | Every drop-in package publishes its pass rate. Each rate only goes up | No instrument yet: one band per package, e.g. `.sdlc/bands/parity.json` |
| Each package's mutation floor only rises                                              | interlace has floors (`mutation-floor.json`). Other repos are not recorded | Every published package has a floor                                   | `npm run mutate:ratchet`                                                |

### 3. It moves faster than any of them

| Key result                                                              | Baseline                                                       | Target                     | Measured by                                                    |
| ----------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------- |
| Presubmit p90 of 5 minutes or less ([FAST-CI](docs/ai-sdlc/FAST-CI.md)) | 3 of 10 repos (eslint 25m, burgee 29m over the 10-min ceiling) | 10 of 10, none over 10 min | `npm run ai-sdlc:ci-duration` → `.sdlc/bands/ci-duration.json` |

### Reciprocity (the impact ledger)

The impact stack in `agents` is a public ledger of what we put into open source and what comes
back. Both sides must grow together.

| Key result                                                                       | Baseline                                                  | Target                        | Measured by                   |
| -------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------- | ----------------------------- |
| Outbound engagement (comments, external PRs, reviews) is a ratchet in the ledger | Not wired (about 30 engaged articles sit in a local file) | Wired, and rising every month | `agents` impact ingest, daily |

## What we are not doing

- **No telemetry** in published packages. Adoption is read from public data or not at all.
- **No downloads or follower counts** as a goal. They are easy to game and say nothing about use.
- **No leaderboard.** The question is whether we are growing, not whether we are winning.
- **No hosted service.** The first one brings a monthly bill and ends the "costs nothing" promise.
- **No metric that is only a number.** A new metric must strengthen proof of work, reciprocity,
  discipline or the security story. If it does not, don't ship it.

## How this file is kept

- Maintain reads each instrument. A key result that falls behind its target becomes a new
  `intent.md`, as every breached band does.
- Building a missing instrument goes through the normal loop: intent, spec, Build.
- Ofri sets and changes targets (a one-door decision). Agents fill in baselines.
