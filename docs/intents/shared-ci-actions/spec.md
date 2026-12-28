# Design — Shared CI actions for our TypeScript monorepos

Intent: [`intent.md`](./intent.md). **Status:** draft.

---

## Requirements

- **R1** A public repository, `ofri-peretz/ts-monorepo-ci`, with one directory per action.
- **R2** `setup` installs Node from `.nvmrc`, restores `node_modules` by lockfile, and restores the
  Turborepo cache. Only `main` saves that cache, and no restore key matches on the operating system
  alone.
- **R3** `affected` prints the workspaces a pull request can change, as JSON. When it cannot tell, it
  answers "everything", and says why in the job summary.
- **R4** `report-failure` opens one issue per scheduled workflow, comments on it when it fails again,
  and closes it when the workflow recovers.
- **R5** Every action writes to the job summary what it ran, what it reused and how long it took.
- **R6** Each action is tested in its own repository on Linux, macOS and Windows, on a small fixture
  monorepo, including a failing case.

## Design

Composite actions, not reusable workflows: a step inside an existing job leaves the names of the
required checks alone. Logic beyond a few lines is a Node script beside its `action.yml`, with no
dependencies and no build step.

`affected` starts from burgee's `scripts/affected.mts`, which already falls back to everything. Its
burgee-only table of undeclared reads becomes an input.

Order, one pull request each:

1. The repository, with `setup` and its tests.
2. interlace moves to `setup`. It gains the most, having no Turborepo cache on pull requests today.
3. burgee and eslint move to `setup`; their copies are deleted.
4. `report-failure`, then `affected`, in the same way.

Consumers pin the commit SHA with the version in a comment, and Dependabot opens the updates. A bad
version is undone by reverting that one line.

## Verification

Each move is compared with the 12 pull requests before it. A move that makes the install step slower
is reverted.

**Check:** `for r in burgee eslint interlace; do gh api "repos/ofri-peretz/$r/contents/.github/actions" --jq '.[].name' | grep -qxE 'setup|install' && exit 1; gh search code --repo "ofri-peretz/$r" 'ofri-peretz/ts-monorepo-ci/setup@' --json path --jq 'length > 0' | grep -qx true || exit 1; done`

## Rejected alternatives

- **Keep them in burgee**, where `hookset-check.yml` lives. That workflow runs burgee's own product;
  these serve a stack, and a consumer should not follow burgee's releases to get them.
- **An npm package.** Setup runs before anything is installed.
- **Reusable workflows.** They rename the required checks and cannot share a job's machine, so each
  one waits for another runner.
- **Sharing everything at once.** Format checks, cancelling the runs of closed pull requests, and
  Storybook scoping follow once a version of each has proved itself in one repository.

## Out of scope

Other stacks, a hosted cache service, and publishing to the GitHub Marketplace.
