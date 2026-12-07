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

## The strategy

Two stages, run by agents, so the calendar is not the constraint.

1. **Open source earns credibility.** Every package stays fully free. It is proven by the
   incumbent's own tests, adopted by outside projects, and used by companies.
2. **Commercial products earn money.** Products like lanai are built on the open-source
   packages and dogfood them. Their revenue numbers stay private and are not in this file.

## The products, in order

| Order | Repo       | Goal                                                                                                                                                                                                | Headline number                                                                            | Baseline     | Target (2027-03-31) |
| ----- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------ | ------------------- |
| 1     | eslint     | The #1 place people look for lint rules in the npm ecosystem. Security and mistakes in AI-written code first; all quality rules after                                                               | Search position of our catalog page for "eslint security rules" and "eslint ai code rules" | Not measured | Top 3 for both      |
| 2     | burgee     | The home for any JS/TS tooling, end-to-end and dependency-free, not only CLIs ([VISION](https://github.com/ofri-peretz/burgee/blob/main/VISION.md)). Each package has its own headline number there | Outside CLIs built on burgee. commander's own suite is the floor: 1418 of 1418 passing     | Not measured | 25                  |
| 3     | interlace  | The design system and AI-SDLC tooling every repo here builds on                                                                                                                                     | Repos passing every AI-SDLC check (proposed)                                               | 7            | Every repo          |
| 4     | serverless | Not set yet                                                                                                                                                                                         | Not set yet                                                                                |              |                     |

For eslint, the rule catalog page is the product: searchers land on it, and it sends them to
the package. It lists each incumbent's rule in one line, linked to ours. The tools behind the
work (agents, subagent-gateway, impact-ingest) get no key results of their own.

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

### 4. Open-source goals: adoption and reach

Adoption comes first: a dependent or a company is use, and a follower or a download is reach.
Our own products count apart, as dogfooding. Targets are proposed defaults; Ofri sets them.

| Goal                                                                  | Baseline (2026-12-06)                   | Target (2027-03-31) | Measured by                                                                         |
| --------------------------------------------------------------------- | --------------------------------------- | ------------------- | ----------------------------------------------------------------------------------- |
| **Adoption:** outside dependents, public repos not ours and not forks | Not measured                            | 100                 | No instrument yet: our packages in public lockfiles or `package.json`               |
| **Adoption:** companies using our packages, the count and the names   | Not measured                            | 10 named            | No instrument yet: a company-org public lockfile, or the company saying so publicly |
| **Adoption:** our packages merged upstream into open-source projects  | Not counted in one place                | 20 merged PRs       | `agents` impact ingest (external PRs)                                               |
| **Reach:** weekly npm downloads, all our packages                     | about 136k (85 unscoped packages of 94) | 300k                | npm downloads API, read by `agents` impact ingest                                   |
| **Reach:** GitHub stars across our repos                              | 1                                       | 250                 | GitHub API                                                                          |
| **Reach:** GitHub followers                                           | 15                                      | 100                 | GitHub API                                                                          |
| **Reach:** LinkedIn and dev.to followers                              | Not collected                           | Twice the baseline  | No instrument yet: read once by hand, then by `agents` impact ingest                |

### Reciprocity (the impact ledger)

The impact stack in `agents` is a public ledger of what we put into open source and what comes
back. Both sides must grow together.

| Key result                                                                       | Baseline                                                  | Target                        | Measured by                   |
| -------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------- | ----------------------------- |
| Outbound engagement (comments, external PRs, reviews) is a ratchet in the ledger | Not wired (about 30 engaged articles sit in a local file) | Wired, and rising every month | `agents` impact ingest, daily |

## What we are not doing

- **No telemetry** in published packages. Adoption is read from public data or not at all.
- **Downloads, stars and followers are signals, never the headline.** They are easy to game and
  say little about use, so no key result is set on them alone.
- **No hosted service.** The first one brings a monthly bill and ends the "costs nothing" promise.
- **No metric that is only a number.** A new metric must strengthen proof of work, reciprocity,
  discipline or the security story. If it does not, don't ship it.

## How this file is kept

- Maintain reads each instrument. A key result that falls behind its target becomes a new
  `intent.md`, as every breached band does.
- Building a missing instrument goes through the normal loop: intent, spec, Build.
- Ofri sets and changes targets (a one-door decision). Agents fill in baselines.
