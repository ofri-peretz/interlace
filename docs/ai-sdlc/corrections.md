# Corrections: every rule we re-taught an agent, and the check that now enforces it

Lauren Tan (AI Engineer, 2026-11-14): when you correct an agent, turn the correction into a
deterministic check and clean up the old cases first. A row whose check is `none` is prose an agent
can ignore. `scripts/ai-sdlc/ai-sdlc.test.mjs` fails if the `none` rows grow past the cap below;
close one, then lower the cap in the same PR.

<!-- open-max: 8 -->

| Correction                                                | Check                                           |
| :-------------------------------------------------------- | :---------------------------------------------- |
| Never `--no-verify`, never disable hooks                  | `guard-bash.mjs` PreToolUse                     |
| Never force-push or delete a remote branch                | `guard-bash.mjs` `forcePushes`                  |
| A commit carries its proof                                | `hookset-provedone` commit-msg (`Verified-by:`) |
| Commit scope from the allowed list, footer ≤100 chars     | commitlint                                      |
| A spec records what it rejected                           | `npm run intent:check`                          |
| Never weaken a test to make it pass                       | `truepass diff` at pre-push                     |
| No shouted rules (IMPORTANT, MUST) in CLAUDE.md           | audit row `no emphasis words`                   |
| A skill description says when to use it                   | audit row `skill triggers`                      |
| A skill records the failures it already hit               | audit row `skill gotchas`                       |
| No new disable, ignore or "workaround" comment            | test `excuse comments` (`EXCUSES_MAX`)          |
| Doubling PRs is not bought with reverts                   | `pace.mjs` band `revertsPer1000Max`             |
| Never auto-merge a `chore(release)` PR                    | none                                            |
| No `sleep N` poll loops; wait on a notification           | none                                            |
| No `git stash`                                            | none                                            |
| Stay under 60% of the GitHub rate limit                   | none                                            |
| One install/test/push job per pair of sessions at most    | none                                            |
| Read `origin/main`, not the working tree, before a claim  | none                                            |
| No inline styles; components from the design system first | none                                            |
| Links in messages are clickable                           | none                                            |
