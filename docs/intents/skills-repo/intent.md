# Intent — one MIT skills repo, versioned, where every skill change has to prove it helps

**Status:** draft · written 2026-12-08. Not accepted: a human accepts at Design→Build (the
`spec-accepted` label). The design is in [spec.md](./spec.md).

## What is wanted

One public, MIT-licensed repo that holds our skills as versioned Claude Code plugins. Every change
to a skill must show, through its eval, that it did not make the skill worse. A Watch on each of
our top five sources keeps the skills improving.

## Why now

Our skills have no home and no measure.

- They are scattered: about 230 skill folders in `agents/skills`, 5 in `docs/ai-sdlc/skills` here,
  more in `agent-rules` and `agents-ai-sdlc` (each with its own `marketplace.json`), and copies
  vendored by `hookset`. A find for `SKILL.md` under `~/repos` returns about 9.3k files, most of
  them worktree or vendored copies (searched 2026-12-08).
- Nothing measures whether a skill edit made the skill better. Two of our
  [top five sources](../../ai-sdlc/RESOURCES.md) show the range: `mattpocock/skills` gates only
  frontmatter (`check-frontmatter.mjs`: YAML parses, `name` and `description` present) and has no
  evals; `obra/superpowers` grades real agent transcripts in a separate evals repo, but those runs
  do not gate a merge. Neither blocks a change that makes a skill worse.
- Nothing reads the top five for us. `anthropic-watch` covers source 1 only, and what we take from
  the other four is copied by hand when someone notices.

## Success criteria

When this is done, these commands pass:

1. `gh repo view ofri-peretz/skills --json visibility,licenseInfo` prints `PUBLIC` and `MIT`.
2. `claude plugin marketplace add ofri-peretz/skills` then `claude plugin install <plugin>@ofri-skills`
   installs each plugin the repo lists.
3. `npm run check` in that repo exits non-zero when any of these is true: a `SKILL.md` has bad
   frontmatter; a skill changed without a version bump and a changelog line; a plugin's manifest
   version disagrees with `package.json`; a changed skill's eval score is lower than the score
   stored on `main` (a **Ratchet**); the stored eval result is older than the skill it scores.
4. Each of the five sources in `RESOURCES.md` has a **Watch** on a schedule. Each run files one
   issue per change worth taking, and a **Scout** opens a PR for it that carries the eval delta.

## Constraints

- MIT license. Anything vendored from another repo keeps its attribution in `NOTICE`.
- No runtime dependencies (PRINCIPLES.md). The repo ships packages, not a service.

## Out of scope

- Moving all ~230 skills. The repo starts with a seed set (spec step 3); the rest move later, one
  PR per plugin, each through the same gates.
- Codex, Gemini and Cursor manifests. Claude Code first.
- Paid eval services or hosted runners. Evals run on our own Claude Code, locally.
- Scout PRs that publish. A release still goes through a `chore(release)` PR that Ofri merges.

## Domain terms

Uses **Intent**, **Spec**, **Human gate**, **Gate**, **Ratchet**, **Post-submit** and **Scout** as
`GLOSSARY.md` defines them. Adds **Watch** and **Skill eval** to `GLOSSARY.md` in this PR. "Scout"
keeps its meaning: the agent that turns an issue into a PR. What reads a source on a schedule
is a Watch.
