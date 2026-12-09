# Spec — `ofri-peretz/skills`

Implements [intent.md](./intent.md). Not accepted until the `spec-accepted` label is on this PR.

## Design

One public MIT repo, `ofri-peretz/skills`, that is a Claude Code plugin marketplace. Layout copied
from `mattpocock/skills` (which is MIT): `plugins/<plugin>/skills/<skill>/SKILL.md`,
`.claude-plugin/marketplace.json`, changesets for releases. Added on top: a version per skill, and a
**Skill eval** per skill whose score is a **Ratchet**.

- **Skill version.** Each skill's frontmatter has `metadata.version` (semver) and a
  `CHANGELOG.md` beside it. A plugin's version comes from changesets, as in mattpocock's repo.
- **Skill eval.** This is superpowers' transcript grading, run as a gate. `evals/<skill>.json`
  lists cases of two kinds. _Trigger_ cases give a prompt and say whether the skill should load,
  as skill-creator does. _Task_ cases give a prompt and deterministic checks on the transcript
  (a file exists, a command ran, a phrase is absent). `npm run eval -- <skill>` runs each case
  through `claude -p` three times with the plugin loaded and once without it. It writes
  `evals/<skill>.result.json`: pass rate, the no-skill pass rate, median tokens and the
  `SKILL.md` hash it scored.
- **Why the result is committed.** CI cannot run Claude without an API key, and keys and billing
  are Ofri's call. So the eval runs at pre-push on our own Claude Code, and CI only checks the
  stored result: its hash matches the current `SKILL.md` and its score is not lower than `main`'s.
  The eval delta is then part of the PR diff for the reviewer to see.
- **Watches and the Scout.** One scheduled task per source, built like `anthropic-watch` and the
  `oss-adoption-scout` task: read what changed since the last run (commits, releases, posts), and
  file an issue labelled `watch:<source>` for each change one of our skills should take. The
  existing Scout picks the issue up and opens a PR. That PR passes the same gates as any other.

## Rejected alternatives

- Per-plugin versions only, as mattpocock does. A plugin bump does not tell you which skill
  changed, and the ratchet is kept per skill.
- Running evals in CI on an API key. It costs money each run and needs a secret.

## Steps

Each step's proof command fails before the step is done.

1. **Create the repo** per [NEW_REPO.md](../../ai-sdlc/NEW_REPO.md): public, MIT `LICENSE`,
   hookset hooks, the shared CI workflows.
   Proof: `gh repo view ofri-peretz/skills --json licenseInfo --jq .licenseInfo.key` prints `mit`.
2. **Static gates.** `scripts/check-frontmatter.mjs` (mattpocock's checks, plus: `name` matches
   the folder, the description is under 1024 characters, and `metadata.version` is semver),
   `scripts/check-versions.mjs` (a changed skill bumps its version and its changelog; manifest
   versions match `package.json`), and `npm run check` running both.
   Proof: `npm run check` exits 1 on `fixtures/bad-skill/` and 0 on the repo.
3. **Seed set.** Move the five `docs/ai-sdlc/skills` from interlace (`ai-sdlc-loop`,
   `morning-briefing`, `pr-review`, `docs-drift`, `anthropic-watch`), plus `plan` and `verify`,
   into a plugin named `ai-sdlc`. Vendor `grilling` and `domain-modeling` from mattpocock/skills
   with MIT attribution in `NOTICE`. Point `npm run ai-sdlc:install` in interlace at the
   marketplace.
   Proof: `claude plugin install ai-sdlc@ofri-skills` and then `claude plugin list` shows it.
4. **Skill eval runner.** `scripts/eval.mjs`, plus `evals/<skill>.json` with at least three
   trigger cases and two task cases for each seed skill.
   Proof: `npm run eval -- plan` writes `evals/plan.result.json` with a pass rate above the
   no-skill pass rate.
5. **Eval gates.** `scripts/check-evals.mjs`, added to `npm run check` and to pre-push: the stored
   hash matches `SKILL.md`, and the score is at least `main`'s.
   Proof: lowering a case's expected pass makes `npm run check` exit 1.
6. **Watches.** Five scheduled tasks, one per row of `RESOURCES.md`, each filing
   `watch:<source>` issues on `ofri-peretz/skills`. Each one dedupes by keeping its last-seen
   cursor in `watch-state/<source>.json` in the repo.
   Proof: `node scripts/watch.mjs mattpocock --dry-run` lists changes since the stored cursor and
   exits 0. With an empty cursor it lists more than zero.
7. **Release.** Changesets opens a `chore(release)` PR. Ofri merges it, and a tag publishes the
   marketplace.
   Proof: `gh release list -R ofri-peretz/skills` shows `v0.1.0`.

## Checks

- `fixtures/bad-skill/` (missing `name`, version not bumped, stale eval hash) proves each static
  and eval gate red. It runs in `npm test`.
- The eval ratchet is proven red in step 5 before it is trusted (`verify-the-instrument`).

## Open decisions (default in brackets)

1. Repo name: [`ofri-peretz/skills`, marketplace `ofri-skills`].
2. How the evals are graded: [deterministic checks only for now]. A model grader like
   superpowers' comes later, once the deterministic cases plateau.
3. Watch cadence: [weekly for all five; Anthropic Engineering daily, since anthropic-watch
   already runs daily].
4. Do Scout PRs auto-merge? [yes when every gate is green and no skill's score drops, which makes
   them two-door; a release still needs Ofri].
5. Making the repo public is a one-door step under Ofri's name. Accepting this spec counts as the
   approval for step 1.
