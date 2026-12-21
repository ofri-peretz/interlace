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
- **R6** Adoption, with every license recorded in `NOTICE`:
  - Every skill that mattpocock's plugin manifest lists is vendored at a pinned commit, byte for
    byte. It needs no eval to enter. R2's version bump, R3's wording and length gates and R4's
    evals do not apply to it: its version is the upstream commit.
  - Dropping, replacing or editing one of them needs an eval result where our version wins. From
    then on it is our skill, and R2 to R5 apply.
  - A skill from any other source enters only with an eval result that beats the incumbent for the
    same job, or beats no skill at all.
- **R7** One **Watch** per top-five source, on a schedule, files `watch:<source>` issues.
- **R8** Interlace's 6 `docs/ai-sdlc/skills` and its `plan` skill move to the `ai-sdlc` plugin.
  Interlace gets them back by sync PR (R9), then deletes `docs/ai-sdlc/skills` and
  `ai-sdlc:install`.
- **R9** `npm run sync` opens or updates one **sync PR** in each active repo:
  - **Which repos:** all under ofri-peretz and ringosec, private ones included, read live from
    GitHub. Forks, archived repos, the profile repo and repos with the topic `no-skills-sync` are
    skipped. No list of repos is stored, because this repo is public.
  - **What it carries:** the skills of the latest release, the hookset version pin, and the output
    of `hookset init --claude`, which holds the shared hooks and checks.
  - **What it leaves alone:** the repo's `CLAUDE.md`, skills the repo wrote, and any synced skill
    that was edited there. The PR body lists the edited ones, since each is a candidate to bring
    back here.
  - **Merging:** squash auto-merge when green. A repo with no required check gets the PR without
    auto-merge, and the run reports it.
- **R10** `npm run sync -- --check` changes nothing. It exits 1 and names each repo that is behind
  the latest release, or whose sync PR is red, in conflict or open for more than a day.
- **R11** Pace does not count sync PRs, so spreading a skill never looks like more work done.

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

- `ai-sdlc`: the moved interlace skills (R8).
- `craft`: every skill in mattpocock's plugin, with his MIT notice (R6). Candidates from other
  sources join with a winning eval. The first are superpowers' `test-driven-development`,
  `systematic-debugging` and `verification-before-completion`, and Anthropic's `skill-creator` for writing evals.

**Watches.** Each Watch works like `anthropic-watch`: `scripts/watch.mjs <source>` reads what
changed since `watch-state/<source>.json` and files an issue for each change. The existing
**Scout** opens the PR.

**Sync.** `scripts/sync.mjs`, on Node with `git` and `gh` and no dependencies. For each repo it
makes a shallow clone in a temporary folder, runs `hookset init --claude`, copies the skills into
`.claude/skills`, and writes `.claude/skills.lock` with the release tag and a hash per skill. No
diff means no PR. The branch is always `chore/skills-sync`: when a sync PR is already open, the run
merges the default branch into it and commits on top, and never force-pushes. A file whose hash
differs from the lock was edited in that repo, so it is left alone. The run works through one repo
at a time and stops when GitHub sends a rate-limit warning.

It runs on our own machine with our own `gh` login, after each release and once a day with
`--check`, so no token is stored in CI. The session that runs it owns every sync PR until it
merges.

Repos get copies, not the plugin, because Claude Code does not load a plugin for someone who has
not installed it, even when the project enables it. The marketplace is for people outside our
repos. Using both in one repo would load each skill twice.

**Order of work:**

1. Create the repo (NEW_REPO.md).
2. Static gates and their fixtures (R2, R3).
3. Move the `ai-sdlc` plugin (R8).
4. The eval runner and seed evals (R4).
5. The ratchet (R5).
6. Vendor mattpocock's skills, then try the other `craft` candidates (R6).
7. The Watches (R7).
8. hookset takes its skills from here, and `hookset check` reads `.claude/skills.lock`.
9. Cut `v0.1.0` through a `chore(release)` PR, which Ofri merges.
10. Sync (R9, R10), and leave `chore/skills-sync` out of `scripts/ai-sdlc/pace.mjs` (R11). Interlace
    goes first, then one ringosec repo, then the rest once both have merged green.

## Verification

`fixtures/` holds one broken skill per gate (R2, R3, R5). `npm test` asserts that `npm run check`
exits 1 on each fixture and 0 on the repo. Each gate is seen red on its fixture before it is
trusted (`verify-the-instrument`).

Sync is tested on throwaway local git repos, with no GitHub calls: a repo that is behind gets the
skills and a lock; a second run makes no diff; an edited synced skill, the repo's own skill and its
`CLAUDE.md` come out unchanged; and `--check` exits 1 on a repo that is behind, a red PR and a PR in
conflict.

**Check:** `gh repo view ofri-peretz/skills --json licenseInfo --jq '.licenseInfo.key' | grep -qx mit && npm --prefix ../skills run check && npm --prefix ../skills test && claude plugin install ai-sdlc@ofri-skills && test -z "$(git ls-files docs/ai-sdlc/skills)" && npm --prefix ../skills run sync -- --check`

## Rejected alternatives

- **Per-plugin versions only, as mattpocock does.** A plugin version bump does not say which skill
  changed, and the ratchet is per skill.
- **Running evals in CI on an API key.** It costs money on every run, needs a secret, and both
  are Ofri's call.
- **Keeping skills in interlace.** Interlace is a UI library. Its skill count would grow with
  every unrelated skill (PRINCIPLES: one repo per family).
- **An eval before taking any of mattpocock's skills.** They are maintained and widely used, and an
  eval per skill would delay all of them. Leaving one out is what needs evidence. Other sources
  still need the eval, so the set does not grow just because something looks good.
- **Plugin auto-update instead of PRs.** It is off by default for marketplaces like ours, it skips
  sessions that never installed the plugin, and a bad skill would reach every repo with no check
  in between.
- **A ready-made file-sync GitHub Action.** It needs a token with write access to every repo stored
  in CI, and the one we looked at was last updated in August 2024.

## Out of scope

- The ~230 `agents/skills` (a later intent, one plugin per PR).
- Codex, Gemini and Cursor manifests.
- Interlace's `verify`, `interlace-craft` and the registry's `.well-known/agent-skills`.
- Auto-publishing. A release stays a `chore(release)` PR that Ofri merges.
