# How an AI-authored change is verified

Most pull requests in this repository are written by agents. This page is the path every one of
them takes from idea to merge, and what each step proves. A human contributor follows the same
path; nothing here is weaker for an agent.

The rule behind it: **a rule an agent can break is a check, not a sentence.** Prose in
`AGENTS.md` and the craft skill says what good looks like. The gates below make the parts a
machine can judge impossible to skip.

## The path

| Step                              | Who                                      | What it proves                                                                                                               | Where it lives                                                                                                                                             |
| --------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Read the rules                 | Author agent                             | It knows the design rules before writing UI                                                                                  | [`AGENTS.md`](../AGENTS.md), [craft skill](../.claude/skills/interlace-craft/SKILL.md), [`CONTRIBUTING.md`](../CONTRIBUTING.md)                            |
| 2. Pick work nobody else holds    | Author agent                             | No two agents edit the same files                                                                                            | Open PRs and the area a running task has claimed                                                                                                           |
| 3. Write the change with its test | Author agent                             | A fix has a test that fails on the old code; a component has stories for every state                                         | `packages/ui/__tests__/`, `apps/storybook/src/stories/`                                                                                                    |
| 4. Local gate                     | Hooks                                    | Typecheck, tests (lock tests included), build and the agent-guidance lint all pass                                           | `npm run ci:local` ([`lefthook.yml`](../lefthook.yml))                                                                                                     |
| 5. Commit and push                | Hooks                                    | Conventional commit with a real scope; a `Verified-by:` receipt; no generated registry output staged; a changeset for `packages/ui`; hooks were not skipped | commitlint, provedone (`lefthook.yml` commit-msg), `registry-no-generated` (pre-commit), `changeset` (pre-push), [`.claude/hooks/guard-bash.mjs`](../.claude/hooks/guard-bash.mjs) |
| 6. CI                             | GitHub Actions                           | Everything a machine can judge (next table)                                                                                  | [`.github/workflows/`](../.github/workflows/)                                                                                                              |
| 7. Independent review             | A reviewer that did not write the change | The diff matches the review checklist below                                                                                  | [`claude-code-review.yml`](../.github/workflows/claude-code-review.yml) when enabled, or a separate review agent                                           |
| 8. Merge                          | Author agent                             | Squash merge once every required check is green and the branch is current with `main`                                        | GitHub                                                                                                                                                     |
| 9. Release and adoption           | Release workflow, then consumers         | A changeset becomes a version; consumers take it                                                                             | [`release.yml`](../.github/workflows/release.yml), [versioning](philosophies/VERSIONING_PHILOSOPHY.md)                                                     |

The guard hook denies `--no-verify`, `git commit -n`, `LEFTHOOK=0` and hand-written CI polling
loops. Wait on CI with `gh pr checks <PR> --watch` or a PR subscription.

## What CI checks

| Job                                                                                               | Catches |
| ------------------------------------------------------------------------------------------------- | ------- |
| `typecheck`, `test (lock + unit)` with its halves `test (gates)`, `test (ui 1/2)` and `test (ui 2/2)`, `build (turbo)`                                            | Type errors, broken behaviour, and every design rule written as a lock test: motion (script easing too, typed or keyword), contrast, container scale, breakpoints, theme contract, CSS layers, logical text-align, touch targets, literal radii, numeric z-index, a `*-model.ts` left out of the 100% coverage ratchet, font sizes in px, a state token (hover, active, subtle) that ignores the host's base colour, a hover response with no keyboard twin, the engagement doctrine, and this table out of step with the workflows (`scripts/ci-table-lock.mjs`) |
| `oxlint (affected)`, `eslint (affected)`                                                          | Code smells, security patterns and a11y in JSX (oxlint with the interlace plugins); guidance rules aimed at agents in Markdown, and intents. All of it runs inside `typecheck`; these two required names fail when that job does not pass, and take no runner when it does |
| `packages and registry`                                                                           | One runner, one step per check: a published package whose `exports`, types or packed tarball break for a consumer; a feature PR that commits generated registry output (the release builds it); registry output out of date with sources, items that fail the official shadcn schemas, token file drift, an item without a version, release notes that name components that do not exist; a change to `packages/ui` without a changeset |
| `benchmarks (runner + site)` | A benchmark runner change that breaks its own tests, a contender file the schema rejects, or a site page that no longer builds |
| `changeset / changeset`                                                                           | A change to `packages/ui` without a changeset (pre-push runs the same script); the shared gate does the same for `packages/cli` |
| `hookset / hookset check`, `hookset / provedone receipts`                                         | Git hooks that drift from the pinned hookset presets, and a commit without a `Verified-by:` receipt |
| `registry (e2e install, shadcn)`, `registry (e2e install, interlace-ui)`                         | An item that does not install into a fresh Next.js app, through the shadcn CLI or ours. Runs when the registry, `packages/ui` or the CLI changes, and every night |
| `e2e kit (selftest)`                                                                              | A page check in the e2e kit that does not go red on its broken fixture page. Runs when the kit changes, and every night |
| `storybook (a11y)`, `storybook (a11y 1/12)`                                                       | An axe violation in any story, in every theme; a play function that throws is reported as its own error, not as the axe scan after it. A pull request runs the stories it reaches; `ci-nightly` runs all of `ci.yml`, every story, on main |
| `storybook (a11y matrix 1/8)`                                                                     | An axe violation at phone width, right-to-left, 150% text or more contrast (AAA there); a page that scrolls sideways on a phone or at 150% text; a focus stop with no visible change. Known failures are listed in `visual/a11y-known.json`, which may only shrink |
| `Visual evidence`                                                                                 | A PR that changes what a reader sees without a 390 px and a desktop screenshot in its body |
| `mutation / pr`, `mutation / scope`, `mutation / control`                                         | A changed line of room or game logic (the files `oxmutate.config.json` mutates) that no test notices when it is wrong, a floor lowered, or a survivor nobody triaged in `.sdlc/bands/mutation-survivors.json`. It reports on every pull request (passing at once when no mutated file changed), so it can be a required check; `mutation / control` proves the gate can go red. The nightly full run keeps one issue open while it is red |
| `replz compare`                                                                                   | A change in the CLI's argv-to-plan output that `.sdlc/replz/compare.yaml` does not approve |
| `evals`                                                                                           | A regression in this repo's main output (`evals/run.mjs`) |
| `triggerlist protect`                                                                             | A PR that changes a gate and the code it judges together (observe mode: a warning, not a red check) |
| `trigger-guard`                                                                                   | A workflow that reads the Claude token on an event an outsider can start |
| `Analyze (javascript-typescript)`                                                                 | Security issues in the code (CodeQL) |

When `ci`, `lint` or `release` ends red on a push to main, `main-alarm.yml` opens one issue,
"Main is red: <workflow>", comments on it each red run and closes it on the first green one
(cancelled runs say nothing). While one is open, fix main before merging more: a red check on a
pull request may be main's, not the PR's.

When a lock test fails, fix the component or the token, not the test. A change to a check lands
in its own PR, says why, and never in the same PR as the code it would let through.

## The review checklist

A reviewer reads the diff and checks only the rows whose trigger matches. Findings are tagged
`must-fix`, `should-fix`, `nit` or `pre-existing`, each with the reason it matters.

| Trigger in the diff                                   | Check                                                                                               |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| A behaviour change or a bug fix                       | Is there a test that fails on the old code?                                                         |
| A new component                                       | Does the PR carry everything in [Adding a component](../CONTRIBUTING.md#adding-a-component)?        |
| A colour, size, gap, radius, duration or easing       | Does it come from a token, not a literal value?                                                     |
| A consumer would need a `className` for a common case | Is a prop, variant or compound part missing?                                                        |
| A product name, brand colour, font or copy            | Interlace is brand-neutral. Does it belong in a consumer's tokens instead?                          |
| Motion                                                | Does it explain a change, keep the content in the server HTML, and do nothing under reduced motion? |
| Text or interactive colour                            | Does it meet AA, aiming for AAA on body text, in light, dark and more contrast?                     |
| Keyboard, focus or touch                              | Is there a keyboard path, a visible focus ring clear of text, and a 44px target where it applies?   |
| Layout                                                | Does it reflow at 320px and at 150% text size, and work right-to-left?                              |
| A test, lock, baseline or workflow changed            | Is this the only kind of change in the PR, and is the reason in the description?                    |
| A visual baseline was updated                         | Is the visual change intended and described in the PR?                                              |
| Exported API changed                                  | Are the stories, docs, the craft skill and `llms` surfaces updated with it?                         |

Misses the reviewer finds in merged PRs go in [`lessons.md`](lessons.md), each with the check that
would have caught it. A miss that happens twice becomes a check.

## Three rounds, then a person

If a check still fails after three rounds of fixing, the agent stops and reports what it tried.
It never skips a check, retries until a flaky run passes, or edits a check to make its own change
pass.

## What a person decides

Agents decide reversible engineering and design choices themselves and merge their own green
PRs. A person decides anything that costs money (for example turning on paid snapshot testing),
anything that cannot be undone, and submitting the registry to an outside directory.

## Keeping this page true

When a gate is added, removed or changed, update the tables above in the same PR. A row that
names a check that no longer exists is a bug. `scripts/ci-table-lock.mjs` (run in
`test (lock + unit)`) fails when the "What CI checks" table and the pull-request jobs in
`.github/workflows` disagree; a job that judges no diff is listed in its `NOT_IN_TABLE` with the
reason.
