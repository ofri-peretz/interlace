# Intent — Shared CI actions for our TypeScript monorepos

**Status:** draft · **Opened:** 2026-12-24 · **Owner:** `@ofri-peretz`

---

## What is wanted

One public repository under `ofri-peretz` holds the GitHub Actions that any npm + Turborepo +
Vitest monorepo of ours can use. A speed-up made there reaches every repository as a version bump,
and a new repository starts fast without copying YAML.

## Why now

The target is every check green within 3 minutes of a push. On 2026-12-24, over the last 12 merged
pull requests, the median was 5.3 minutes in eslint and 13.1 in interlace. Each fix so far was made
once per repository, and the copies have drifted. Non-comment lines on `main` that day:

| Job                                 | burgee                      | eslint                                   | interlace                              |
| ----------------------------------- | --------------------------- | ---------------------------------------- | -------------------------------------- |
| Install and caches                  | `.github/actions/setup`, 84 | `.github/actions/setup`, 182             | `.github/actions/install`, 37          |
| What a pull request affects         | `scripts/affected.mts`, 148 | `scripts/lib/ci-shard-affected.mts`, 135 | `apps/storybook/visual/scope.mjs`, 113 |
| Scheduled run failed, open an issue | `nightly-report.yml`, 161   | `actions/report-failure`, 34             | `scheduled-failure-report.yml`, 56     |

The drift costs time: interlace has no Turborepo cache in its pull request checks, while the other
two do. Sharing already works on a small scale: eslint, interlace and skills call burgee's
`hookset-check.yml`.

## Affected users and systems

The CI of burgee, eslint and interlace first, then our other public repositories on this stack. No
published package changes.

## Constraints

- No required check is dropped, renamed or loosened.
- Consumers pin a full commit SHA. No job that publishes, signs or attests uses these actions.
- No third-party action beyond the `actions/*` ones already in use.
- Repository-specific knowledge stays in the repository that owns it, as an input.

## Success criteria

- burgee, eslint and interlace use the shared setup, and their own copies are deleted.
- The median install step in each is no slower over 12 pull requests than over the 12 before.
- One change in the shared repository reaches all three through dependency pull requests only.

## Open questions

- Whether eslint's lean dependency archive generalises, or stays an input only eslint uses.
