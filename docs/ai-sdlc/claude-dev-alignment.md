# claude.dev best practices → our harness

Every best-practice post on [claude.dev/blog](https://claude.dev/blog/) as of 2026-12-13 (23 posts;
claude.dev has no `/docs` pages, its docs link points to code.claude.com). Each row is one practice,
the post it comes from, and where our repos stand on each repo's default branch. Sibling of
[EVIDENCE.md](./EVIDENCE.md), which does the same for anthropic.com/engineering.

Status: ✅ met · 🟡 partly met · ❌ missing · — not applicable. Repos: interlace, burgee (hookset),
eslint, workshops, subagent-gateway, serverless, agents, whylikedis. Most of the harness comes from
hookset, so one row usually covers every repo; the exceptions are in the per-repo table below.

Checked by `npm run ai-sdlc:audit` today: CLAUDE.md size, emphasis words, feedback loop, evals,
and (new in this change) **skill triggers**. The rest was read by hand on 2026-12-13.

## Checklist

### Harness shape — [unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/)

| ID | Practice | Status | Evidence |
| --- | --- | --- | --- |
| C-1 | Run evals before and after any harness change | 🟡 | burgee has 48 eval files, eslint 40, whylikedis 17; other repos about 2. Hook changes in burgee are not yet gated on an eval run |
| C-2 | No booster words (IMPORTANT, MUST) in CLAUDE.md; measured +11% cost | ✅ | `no emphasis words` audit row passes in every repo (interlace#540); shipped skills checked by `ai-sdlc.test.mjs` |
| C-3 | No per-tool-call reviewer; measured +89% | 🟡 | `verify-before-stop` runs on PreToolUse and PostToolUse, `.claude/settings.json:15` in every hookset repo. Intent open in burgee#2058 |
| C-4 | Don't mandate delegation; measured +55% | ✅ | No CLAUDE.md in scope orders subagent use |
| C-5 | No redundant re-verification; measured +23% | 🟡 | Same hook as C-3, plus the Stop run at `.claude/settings.json:105` |
| C-6 | Size the token budget per task | 🟡 | Auto-compact capped at 200k user-wide; no per-task budget in skills |
| C-7 | Show elapsed time and limits to the agent | ❌ | No `statusLine` in any repo's `.claude/settings.json`. Intent below |
| C-8 | Lean system prompt | ✅ | CLAUDE.md is 3–14 lines in every repo (audit `loaded lines`) |
| C-9 | Give the goal, the reasons and "done when" | ✅ | `docs/ai-sdlc/templates/intent.md:10,15,30`: What is wanted, Why now, Success criteria |
| C-10 | Remove stale rules; say why each kept rule applies | 🟡 | interlace#540 added the harness-audit skill; no scheduled run yet |
| C-11 | Run the `/doctor` prompt audit | 🟡 | harness-audit skill exists; `/doctor` output is not recorded anywhere |
| C-12 | Few, general tools | ✅ | MCP servers per repo: 0–2 in `.mcp.json` |
| C-13 | Raise effort before adding instructions | ❌ | No effort policy written down. Intent below |
| C-14 | Unattended runs report their failures | ✅ | `pr-shepherd` scheduled task and `pr-blockers watch` |

### After the PR — [the work after you open a PR](https://claude.dev/blog/the-work-after-you-open-a-pr/)

| ID | Practice | Status | Evidence |
| --- | --- | --- | --- |
| P-1 | A CLAUDE.md rule only after a pattern repeats on 2+ PRs, approved by a person | 🟡 | Not stated; rules arrive through intents, which are human-gated |
| P-2 | A `verify` skill with frontmatter | ✅ | `.claude/skills/verify/SKILL.md` in interlace, eslint, workshops, serverless, subagent-gateway, agents |
| P-3 | `disable-model-invocation` on maintenance skills | ✅ | 4 of 5 skills in `docs/ai-sdlc/skills/` set it |
| P-4 | Review `.claude/` changes like CI changes | 🟡 | `.github/CODEOWNERS:12` owns the review workflow, not `.claude/` |
| P-5 | Required checks live in CI and branch rules, not only git hooks | ✅ | lefthook mirrors CI; branch protection requires the CI checks (FAST-CI.md) |
| P-6 | No bypass-permissions mode for unattended runs | 🟡 | Scheduled tasks run in the user's own mode; not enforced |

### Verification — [how the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)

| ID | Practice | Status | Evidence |
| --- | --- | --- | --- |
| V-1 | A separate grader with a rubric | ✅ | Claude review on PRs (audit `Claude review`); agents' reviewer subagents |
| V-2 | After three failed rounds, stop and bring in a human | ✅ | `stop-after-3` hook, `.claude/settings.json:37` in every hookset repo |
| V-3 | No skip, sleep or retry for flaky tests | 🟡 | CLAUDE.md rule "never edit the test to make it pass"; no check for added `.skip`/retries |
| V-4 | A change must not modify the checks that judge it | 🟡 | Ratchet bands (`.sdlc/bands/`) can only rise; test edits are not flagged |
| V-5 | Stamp each commit with how it was verified | ❌ | No trailer. Intent below |

### Review, models, teams, cloud

| ID | Practice | Source | Status | Evidence |
| --- | --- | --- | --- | --- |
| R-1 | Short CLAUDE.md plus REVIEW.md read from the base branch | [solving code review](https://claude.dev/blog/solving-code-review-at-anthropic/) | ✅ | audit `REVIEW.md` row passes everywhere |
| R-2 | Cap review rounds at 3 | same | ✅ | `stop-after-3` |
| M-1 | One sandbox per agent | [multi-agent teams](https://claude.dev/blog/safely-scaling-multi-agent-teams-with-fable-5-2/) | 🟡 | One worktree per agent; no `sandbox` setting in any repo |
| M-2 | Hard limits on shared databases | same | — | No agent writes a shared DB here |
| M-3 | Coordinate through git and files, not chat | same | ✅ | Rule 1 of AI-SDLC.md: hand off through a file |
| D-1 | Set `model:` on subagents; small models for search, tests, logs | [which model](https://claude.dev/blog/which-claude-model-should-you-build-with/) | ✅ | agents: all 15 `.claude/agents/*.md` set `model:`; subagent-gateway `agents/*-reader.md:4` and `test-runner.md:4` set `model: haiku` |
| D-2 | Run at low effort, re-run only failures at high | same, [spending your effort](https://claude.dev/blog/spending-your-effort/) | ❌ | Intent below |
| D-3 | The model can verify its own work | same, [task cost](https://claude.dev/blog/what-a-task-costs-on-opus-5-5/) | ✅ | audit `feedback loop` row: `ci:local`, `verify` or `test` in every repo |
| L-1 | Test and run commands in the repo CLAUDE.md; setup in a SessionStart hook | [Claude Code in the cloud](https://claude.dev/blog/claude-code-in-the-cloud/) | 🟡 | Commands are in AGENTS.md (linked from CLAUDE.md); SessionStart runs `worktree-sweep`, not setup |
| A-1 | A spend cap per unattended run | [agent automations](https://claude.dev/blog/building-effective-agent-automations/) | ❌ | Intent below |

### Skills, context, workflows

| Practice | Source | Status | Evidence |
| --- | --- | --- | --- |
| A skill's description is its trigger ("Use when …") | [how we use skills](https://claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills/) | 🟡 | New audit row `skill triggers`; failing repos listed below |
| A Gotchas section in each skill | same | ❌ | No skill under `.claude/skills/` in eslint, workshops or serverless has one |
| SKILL.md as a hub that points to detail files | same | ✅ | ai-sdlc-loop points to LOOPS.md |
| Skill-scoped hooks for risky modes | same | — | No risky-mode skill |
| Each fan-out item gets its own context; adversarial verifier | [dynamic workflows](https://claude.dev/blog/a-harness-for-every-task-dynamic-workflows-in-claude-code/) | ✅ | ai-sdlc-loop runs one agent per intent and a fresh-context reviewer (`LOOPS.md:31`) |
| Untrusted-input readers run without write tools | same | ✅ | subagent-gateway readers are read-only (`tools:` without Edit/Write) |
| Light CLAUDE.md spent on gotchas; verification steps in a skill | [context engineering](https://claude.dev/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models/) | ✅ | CLAUDE.md ≤14 lines; `verify` skill |
| Static content first; updates as messages, not prompt edits | [prompt caching](https://claude.dev/blog/lessons-from-building-claude-code-prompt-caching-is-everything/) | ✅ | Hooks add context as messages; CLAUDE.md is static |
| Start at medium effort; `/clear` between tasks | [task cost](https://claude.dev/blog/what-a-task-costs-on-opus-5-5/) | 🟡 | "New session per task" is in the user CLAUDE.md, not in repos; effort see D-2 |
| `claude plugin validate`/`test`; a guard is a safety net, not a permission system | [mods](https://claude.dev/blog/getting-started-with-claude-code-mods/) | 🟡 | subagent-gateway `.github/workflows/check.yml:24` runs `claude plugin validate --strict`; no other repo ships a plugin |
| Train/test split; grade twice; no failing transcripts in prompts | [eval hillclimbing](https://claude.dev/blog/automating-eval-design-and-hillclimbing/) | 🟡 | No held-out split found in burgee's eval files |
| CLAUDE.md says when to keep going and when to stop; TASKS.md for long runs | [Opus 5.5](https://claude.dev/blog/getting-the-most-out-of-opus-5-5/) | ✅ | AI-SDLC stages and intents; `stop-after-3` |
| A real test before reporting done; drop old-model workarounds | [Sonnet 5.5](https://claude.dev/blog/building-with-claude-sonnet-5-5/) | ✅ | `verify-before-stop` Stop hook |
| A ratcheted deterministic metric gate; a regression test per defect class | [claude.ai faster](https://claude.dev/blog/how-we-made-claude-ai-faster/) | ✅ | `.sdlc/bands/` ratchets; AI-SDLC rule 4 |
| A doc-searching subagent instead of loading docs | [seeing like an agent](https://claude.dev/blog/seeing-like-an-agent/) | ✅ | `subagent-gateway:docs-reader` |

Posts read with no separate practice: [the unreasonable effectiveness of HTML](https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html/),
[our PRs doubled every 45 days](https://claude.dev/blog/our-prs-doubled-every-45-days/),
[chaos loop](https://claude.dev/blog/chaos-loop-claude-docs-launch/) (folded into review and verification above).

## Per-repo exceptions (default branch, 2026-12-13)

| Repo | Gap | Evidence | Where it gets fixed |
| --- | --- | --- | --- |
| interlace | `verify` description had no trigger | `.claude/skills/verify/SKILL.md:3` | this change |
| serverless, subagent-gateway | `verify` description has no trigger | `.claude/skills/verify/SKILL.md:3` | one PR each |
| agents | 9 skill descriptions without a trigger | `.claude/skills/{verify,ship-a-pr,ofri-*,interlace-*}/SKILL.md` | agents PR |
| agents | No hookset hooks: settings hold only empty permissions | `.claude/settings.json:1-7` | follow-up for Ofri (agents is a sync source) |
| blog | `verify`, `write-an-article` without a trigger | `.claude/skills/*/SKILL.md:3` | blog PR |
| every hookset repo | `grill-me`, `grill-with-docs` are vendored without a trigger | hookset `skills/` | burgee follow-up |
| eslint, workshops | Only repos with `permissions.deny` | `.claude/settings.json:4`, `:133` | — |
| whylikedis | Meets the skill-trigger row | — | — |

## What needs the spec-accepted gate

V-5 (commit verification stamp), C-7 (elapsed time and limits in a status line), C-13/D-2 (effort
policy) and A-1 (spend cap per unattended run) change how every session runs, so they go in as one
intent: `docs/intents/claude-dev-harness-gaps/intent.md`.
