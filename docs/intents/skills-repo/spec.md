# Design — `ofri-peretz/skills`

Intent: [`intent.md`](./intent.md). **Status:** draft. Not accepted until the `spec-accepted`
label is on this PR.

---

## Requirements

- **R1** The repo `ofri-peretz/skills` exists, is public and MIT-licensed, and is a Claude Code
  plugin marketplace named `ofri-skills`.
- **R2** Each skill's frontmatter has `metadata.version` (semver), and a `CHANGELOG.md` sits
  beside it. A changed skill must bump both. Plugin versions come from changesets and match
  `package.json`.
- **R3** Static gates, from mattpocock's checks plus the harness-audit lessons:
  - the YAML is valid;
  - `name` matches the folder;
  - the description is ≤ 250 characters, because every description loads into every session;
  - the body has no emphasis words (`IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS` in capitals);
  - no mandate lines ("always use agent X", "before every reply").
- **R4** Each skill has `evals/<skill>.json` with trigger cases (should it load or not) and task
  cases (deterministic checks on the transcript). `npm run eval -- <skill>` writes
  `evals/<skill>.result.json`. That file holds the pass rate, the pass rate with no skill loaded,
  the median tokens, and the hash of the `SKILL.md` it scored.
- **R5** The eval result is a **Ratchet**. CI fails when the stored hash does not match the
  current `SKILL.md`, or when the score is lower than `main`'s.
- **R6** Adoption: an outside skill enters as a PR whose eval result beats the incumbent for the
  same job (or beats no skill at all), with its license recorded in `NOTICE`.
- **R7** One **Watch** per top-five source, on a schedule, files `watch:<source>` issues.
- **R8** Interlace's 6 `docs/ai-sdlc/skills` and its `plan` skill move to the `ai-sdlc` plugin.
  `ai-sdlc:install` installs from the marketplace, and interlace deletes its copies.

## Design

Start from mattpocock's layout, since that repo is MIT: `plugins/<plugin>/skills/<skill>/SKILL.md`,
`.claude-plugin/marketplace.json`, changesets, and `scripts/check-*.mjs` on Node with no
dependencies.

**Evals.** These follow superpowers' transcript grading. Each case runs through `claude -p` three
times with the plugin loaded and once without it. They run at pre-push on our own Claude Code, and
the result is committed. CI does not run Claude: it only checks the stored result (R5), so the
eval delta shows in the PR diff. Grading uses deterministic checks only for now. A model grader
comes later, if the deterministic cases plateau.

**Plugins at the start:**

- `ai-sdlc`: the moved interlace skills (R8), plus `grilling`, `grill-me` and `domain-modeling`
  vendored from mattpocock with their MIT notice.
- `craft`: candidates taken under R6, each one entering only with a winning eval. The first
  candidates are superpowers' `test-driven-development`, `systematic-debugging` and
  `verification-before-completion`, and Anthropic's `skill-creator` for writing evals.

**Watches.** Each Watch works like `anthropic-watch`: `scripts/watch.mjs <source>` reads what
changed since `watch-state/<source>.json` and files an issue for each change. The existing
**Scout** opens the PR.

**Order of work:**

1. Create the repo (NEW_REPO.md).
2. Static gates and their fixtures (R2, R3).
3. Move the `ai-sdlc` plugin (R8).
4. The eval runner and seed evals (R4).
5. The ratchet (R5).
6. Adopt the `craft` candidates (R6).
7. The Watches (R7).
8. Repoint hookset's vendoring.
9. Cut `v0.1.0` through a `chore(release)` PR, which Ofri merges.

## Verification

`fixtures/` holds one broken skill per gate (R2, R3, R5). `npm test` asserts that `npm run check`
exits 1 on each fixture and 0 on the repo. Each gate is seen red on its fixture before it is
trusted (`verify-the-instrument`).

**Check:** `gh repo view ofri-peretz/skills --json licenseInfo --jq '.licenseInfo.key' | grep -qx mit && npm --prefix ../skills run check && npm --prefix ../skills test && claude plugin install ai-sdlc@ofri-skills && test -z "$(git ls-files docs/ai-sdlc/skills .claude/skills/plan)"`

## Rejected alternatives

- **Per-plugin versions only, as mattpocock does.** A plugin version bump does not say which skill
  changed, and the ratchet is per skill.
- **Running evals in CI on an API key.** It costs money on every run, needs a secret, and both
  are Ofri's call.
- **Keeping skills in interlace.** Interlace is a UI library. Its skill count would grow with
  every unrelated skill (PRINCIPLES: one repo per family).
- **Copying a best-in-class skill without an eval.** That is the "audit that only rewards adding"
  hobble the harness review found.

## Out of scope

- The ~230 `agents/skills` (a later intent, one plugin per PR).
- Codex, Gemini and Cursor manifests.
- Interlace's `verify`, `interlace-craft` and the registry's `.well-known/agent-skills`.
- Auto-publishing. A release stays a `chore(release)` PR that Ofri merges.
