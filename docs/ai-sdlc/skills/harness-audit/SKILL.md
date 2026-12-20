---
name: harness-audit
description: Measure a repo's pre-work harness cost (instruction bytes, emphasis words, per-call hooks, skills, pre-push vs CI) and write each breach as a draft intent. Use after a hookset bump or when a repo feels slow.
disable-model-invocation: true
argument-hint: [repo path, default .]
---

Budget: ~20k tokens per repo. Measure; never quote an article's or a README's number.
Work from `origin/main` (`git show origin/main:<path>`), not the working tree.

1. **Instructions.** Bytes of `CLAUDE.md`, `AGENTS.md` and every `@import` they pull in. Count
   `IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS` (interlace's `npm run ai-sdlc:audit` tracks this as
   `no emphasis words`). Then list each rule that no hook, lint rule or CI step enforces.
2. **Hooks.** For each `.claude/settings*.json` hook on `PreToolUse`, `PostToolUse` or
   `UserPromptSubmit`, time it five times by piping the JSON that a Bash `ls` call would send:
   `time (echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | node <hook>)`.
   Subtract bare `node -e 0`, then multiply by the calls in the last 7 days (count `"name":"Bash"` in
   `~/.claude/projects/**/*.jsonl` for that repo's cwd).
3. **Skills and agents.** Count `.claude/skills/*/SKILL.md`, `.claude/agents/*.md` and
   `.claude/commands/*.md`, plus their frontmatter bytes, which load every session. Flag overlaps.
4. **Pre-push vs CI.** Read `lefthook.yml`, including its `remotes:` preset. Sum the step timeouts,
   then compare them with the CI p50 from `npm run ai-sdlc:ci-duration`. A local gate longer than
   CI is a finding.
5. **Mandates.** Find instructions that force delegation or rituals, such as "always use agent X"
   or "run Y before every reply". Each one costs a round trip on every task.

Write one draft intent per real finding: `.sdlc/intents/<slug>/intent.md`, using the What is
wanted / Why now / Affected / Constraints / Success criteria / Open questions sections. Put the
before number in Why now and the target in Success criteria. Every criterion needs a check that
is seen failing first.

Open one PR per repo, holding intents only. Don't enable auto-merge: it stops at spec-accepted.
Skip a repo with nothing material, and say why in one line. A finding in vendored hookset code
goes to burgee once, not to each repo. A work repo (lanai) is read only: write its findings to
`~/repos/.decisions/<repo>-harness-review-<date>.md`.

## Gotchas

- rtk can hide test totals. Write test output to a file and read the exit code.
- `pgrep vitest` also matches editor and watcher processes; match `vitest run` instead.
- Measure every number yourself. An article's figure is not a measurement of this repo.
