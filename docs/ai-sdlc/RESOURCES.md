# Resources: the six sources we build on

Developing with AI moves fast, so we read a few sources closely and turn what we take from each
into a file, a hook or a check. Each row below says what we took and where it lives in
[AI-SDLC.md](AI-SDLC.md).

## The top six

| #   | Source                                                                                           | What we take                                                                                                                                        | Where it lands                                                                 |
| :-- | :----------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| 1   | [Anthropic Engineering](https://www.anthropic.com/engineering)                                   | How to build agents and evals: context engineering, subagents, tool design, long-running harnesses                                                  | Context comes first; Measure how Claude is doing                               |
| 2   | [mattpocock/skills](https://github.com/mattpocock/skills)                                        | `grill-me`/`grilling` (settle a plan before writing it) and `domain-modeling` (glossary and ADRs kept in step with the code), vendored by `hookset` | Stage 1 Plan and Stage 2 Design; `hookset init --claude`                       |
| 3   | [The AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) | Six stages that hand off through committed files, with a human gate at Design→Build and at Deploy                                                   | The six stages; the four rules                                                 |
| 4   | [obra/superpowers](https://github.com/obra/superpowers)                                          | Process skills that fire before work starts: brainstorm, write a plan, test first, verify before claiming done                                      | Rule 2 (a feedback loop first); Stage 4 Test                                   |
| 5   | [github/spec-kit](https://github.com/github/spec-kit)                                            | A spec as the source the code is built from, reviewed before any build                                                                              | `spec.md` and the `spec-accepted` gate                                         |
| 6   | [claude.dev](https://claude.dev/blog/)                                                           | How the Claude Code team works: verification, code review, harnesses, the work after a PR opens                                                     | [claude-dev-alignment.md](claude-dev-alignment.md); `audit.mjs` skill triggers |

`hookset init --claude` writes the skills from row 2, our `plan` skill (rows 3 and 5) and the
shared PR checklist into every repo, and `hookset check` reports any that go missing.

## Practices worth copying

Five practices from AI-infra work in a production web app. Each is a few lines of config, and
each turned a rule agents kept breaking into a check.

1. **Lock the tests.** A PreToolUse hook refuses edits to locked test files, and a second hook
   asks a human before any change that weakens a test (deletes an assertion, adds `.skip`).
   Rule 2 says never edit the test to make it pass; this makes it a check. Lock every way a file
   can change, shell commands included, not only the Edit tool.
2. **Two lint configs.** A fast one runs on every edit (a PostToolUse hook, under a second); the
   full type-aware one runs at pre-push. The agent gets feedback while it still has context.
3. **A floor-prompt eval.** A fixed set of short prompts ("add a button", "fix this test") runs
   against the repo's agent setup, and each answer is graded against the floor. A change to
   CLAUDE.md, a skill or a hook must not lower the score.
4. **Map each SDLC step to what enforces it.** One table: step, the hook or check that enforces
   it, and the command that proves it. A step with no enforcer is a gap, and it is written down.
5. **Cap the review at five nits.** `REVIEW.md` tells the reviewer to report correctness first and
   at most five style nits, so the findings that matter are not lost in noise.
