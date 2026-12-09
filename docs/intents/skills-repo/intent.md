# Intent — our skills move to one MIT repo, `ofri-peretz/skills`, where a change must prove it helps

**Status:** review · **Opened:** `2026-12-08` · **Owner:** `@ofri-peretz` · asked for in chat on
2026-12-08/09. Ofri wants a skills repo like `mattpocock/skills`, MIT-licensed, with versioned
skills and plugins. It takes the best skills and gates from our [top five sources](../../ai-sdlc/RESOURCES.md),
keeps improving through scheduled watches, holds the skills that live in interlace today, and
follows the harness-weight lessons in [harness-audit](../../ai-sdlc/skills/harness-audit/SKILL.md).

## What is wanted

`ofri-peretz/skills` is the one source of our general-purpose skills. It is public and MIT,
installable as a Claude Code plugin marketplace, and every skill in it has a version.

- A skill change lands only if the skill's **Skill eval** does not drop, and the skill's
  always-loaded cost (its description bytes) stays inside budget.
- A skill from outside, such as `mattpocock/skills`, `obra/superpowers` or Anthropic's
  `skill-creator`, is adopted only when its eval beats the skill we already ship for the same job.
  Otherwise it is not adopted.
- A **Watch** per top-five source files issues for changes worth taking, and the **Scout** turns
  each one into a PR through the same gates.
- Interlace stops holding these skills itself, and gets them from the marketplace.

## Why now

- **Interlace holds skills that are not about interlace.** There are 6 in `docs/ai-sdlc/skills`
  (`ai-sdlc-loop`, `anthropic-watch`, `docs-drift`, `harness-audit`, `morning-briefing`,
  `pr-review`) plus `plan` in `.claude/skills`, and `ai-sdlc:install` copies 4 of them into
  `~/.claude/skills` by hand. More live elsewhere: about 230 in `agents/skills`, and more in
  `agent-rules` and `agents-ai-sdlc`, each repo with its own `marketplace.json`. A find for
  `SKILL.md` under `~/repos` returned about 9.3k files on 2026-12-08, most of them copies.
- **Nothing measures whether a skill edit helps.** `mattpocock/skills` CI checks only frontmatter
  (`check-frontmatter.mjs`) and has no evals. superpowers grades transcripts in a separate evals
  repo, but those runs never gate a merge. Our own audit rewards adding things: the
  harness-audit-weight intent found every repo scoring 16/16 on presence checks.
- **Nothing reads the top five for us.** `anthropic-watch` covers source 1 only.

## Affected users and systems

- Interlace: `docs/ai-sdlc/skills/*`, `.claude/skills/plan`, `scripts/ai-sdlc/install.mjs`.
- hookset (burgee): it vendors `grilling`, `grill-me` and `domain-modeling` from
  mattpocock/skills, and would vendor them from `ofri-peretz/skills` instead.
- Every repo that runs `hookset init --claude` or `ai-sdlc:install`.
- Staying put: interlace's `verify` and `interlace-craft`, and the registry's
  `.well-known/agent-skills`. These are about interlace itself, or are its public interface.

## Constraints

- MIT. A vendored skill keeps its license and attribution in `NOTICE`. Anthropic's Apache-2.0
  skills qualify; a non-permissive license does not.
- No runtime dependencies (PRINCIPLES.md). Packages, not a service.
- No paid eval service, and no API key in CI. Evals run on our own Claude Code.
- A move never leaves a skill missing. Interlace deletes its copy only after the marketplace
  install works.

## Success criteria

1. `gh repo view ofri-peretz/skills --json licenseInfo --jq .licenseInfo.key` prints `mit`.
2. `claude plugin install ai-sdlc@ofri-skills` installs every skill listed under "What is wanted",
   and `git -C interlace ls-files docs/ai-sdlc/skills .claude/skills/plan` prints nothing.
3. `npm run check` in the skills repo exits 1 on each fixture in `fixtures/` (bad frontmatter;
   no version bump; a description over budget; an emphasis word; a stale eval hash; a lower eval
   score) and exits 0 on the repo.
4. Each adopted outside skill has a stored eval result that beats the skill it replaced, or that
   beats having no skill when nothing was there before.
5. `gh issue list -R ofri-peretz/skills -l watch` shows at least one issue from each of the 5 watches.

## Open questions

- Which of the ~230 `agents/skills` are general enough to move? A later intent answers that, one
  plugin per PR. They are not in this one.
