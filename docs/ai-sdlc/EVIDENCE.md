# Evidence ledger: Anthropic engineering → our baseline

Every post on [anthropic.com/engineering](https://www.anthropic.com/engineering) as of 2026-11-25,
the practice each one recommends, the result Anthropic **measured** for it (quoted, with what was
measured), and where we stand. "No measurement" means the post argues the practice without a
number, so we treat it as guidance, not proof.

Status: ✅ in the baseline and checked by the audit · 🟡 practised, not checked · ⬜ not adopted
· — not applicable to us.

Review this ledger when a new post appears. A new practice with a measured result goes into
[AI-SDLC.md](AI-SDLC.md) or gets a reason here for why not.

| ID | Post | Practice | Anthropic's evidence | Us |
| :-- | :-- | :-- | :-- | :-- |
| <a id="e-1"></a>E-1 | [Migrating our Messages API to Rust](https://www.anthropic.com/research/migrating-api-to-rust) (2026-11-25) | Shadow traffic through old and new implementations; group diffs by fingerprint | Input match ~24% → 99.6%; ~70% less CPU and >80% less memory per request | — (compat-oracle in burgee is the same idea for CLI parity) |
| <a id="e-2"></a>E-2 | [Building strong safety evaluations](https://www.anthropic.com/research/building-strong-safety-evaluations) (2026-11-13) | State what an eval measures before collecting data; validate graders against human labels | Surface gap up to 34 points between API and claude.ai on the same eval | 🟡 eslint benchmark ground truth |
| <a id="e-3"></a>E-3 | [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory) (2026-11-06) | Offline "dreaming" pass checks memory notes against transcripts | CL-Bench, Opus 5.5: 0.655 → 0.838 with memory; wiki accuracy 13% → 48% as dreaming scaled 2 → 128 sessions | ⬜ memory files exist, no correction pass |
| <a id="e-4"></a>E-4 | [Redesigning source control at Anthropic](https://www.anthropic.com/research/redesigning-source-control) (2026-10-13) | Content-addressed servers; clients fetch only needed trees | 2,500 → 30,000+ merges/day; checkouts two orders of magnitude faster | — (our scale; reuse warm worktrees instead) |
| <a id="e-5"></a>E-5 | [How we contain Claude across products](https://www.anthropic.com/research/how-we-contain-claude) (2026-05-25) | Enforce limits at the environment layer; each allowlisted host is a capability grant | OS sandbox cuts permission prompts 84%; users approve ~93% of prompts | 🟡 hooks + deny rules |
| <a id="e-6"></a>E-6 | [April 23 postmortem](https://www.anthropic.com/research/april-23-postmortem) (2026-04-23) | Run a broad eval suite and ablations on every system-prompt change | One ablation showed a 3% drop on both Opus 4.6 and 4.7 | 🟡 eslint `evals.yml` fires on CLAUDE.md/hook changes |
| <a id="e-7"></a>E-7 | [Scaling Managed Agents](https://www.anthropic.com/research/managed-agents) (2026-04-08) | Stateless harness, sessions logged outside it | p50 TTFT −60%, p95 −90% | — |
| <a id="e-8"></a>E-8 | [How we built Claude Code auto mode](https://www.anthropic.com/research/claude-code-auto-mode) (2026-03-25) | Gate tool calls with an action classifier; measure FPR and FNR before granting autonomy | FPR 0.4% (n=10,000), FNR 17% on real overeager actions (n=52) | 🟡 release-gate hook asks before deploy/publish |
| <a id="e-9"></a>E-9 | [Harness design for long-running apps](https://www.anthropic.com/research/harness-design-long-running-apps) (2026-03-24) | A separate, skeptically tuned evaluator agent tests the live result | Full harness 6 h / $200 vs solo 20 min / $9: far better output at 20× the cost | ✅ Claude review (triggerlist) is a separate reviewer |
| <a id="e-10"></a>E-10 | [Eval awareness in BrowseComp](https://www.anthropic.com/research/eval-awareness-browsecomp) (2026-03-06) | Filter eval search results for benchmark identifiers | 9 of 1,266 runs contaminated; multi-agent 3.7× more unintended solutions | — |
| <a id="e-11"></a>E-11 | [Building a C compiler with parallel Claudes](https://www.anthropic.com/research/building-c-compiler) (2026-02-05) | High-quality tests are the verifier; keep test output short | 16 agents, ~2,000 sessions, 99% pass on most compiler suites | ✅ feedback loop; rtk + test-runner keep output short |
| <a id="e-12"></a>E-12 | [Quantifying infrastructure noise](https://www.anthropic.com/research/infrastructure-noise) (2026-02-05) | Guaranteed resources plus a hard kill limit per eval task | Infra errors 5.8% → 0.5%; 6-point score gap across setups (p<0.01) | 🟡 bench runners pin resources |
| <a id="e-13"></a>E-13 | [Designing AI-resistant technical evaluations](https://www.anthropic.com/research/AI-resistant-technical-evaluations) (2026-01-21) | Re-run take-homes against each new model | Opus 4.5 matched the best 2-hour human result | — |
| <a id="e-14"></a>E-14 | [Demystifying evals for AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) (2026-01-09) | Start with 20–50 tasks drawn from real failures | CORE-Bench 42% → 95% after fixing grading bugs | ✅ eslint (20 cases), burgee; ⬜ other repos |
| <a id="e-15"></a>E-15 | [Effective harnesses for long-running agents](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) (2025-11-26) | Each session leaves a progress log and commits | No measurement | ✅ rule 1, intents |
| <a id="e-16"></a>E-16 | [Advanced tool use](https://www.anthropic.com/research/advanced-tool-use) (2025-11-24) | Defer rarely used tool definitions | ~77K → ~8.7K tokens (−85%); MCP accuracy, Opus 4.5: 79.5% → 88.1% | 🟡 Claude Code defers MCP tools; measured by start context |
| <a id="e-17"></a>E-17 | [Code execution with MCP](https://www.anthropic.com/research/code-execution-with-mcp) (2025-11-04) | Expose MCP servers as code APIs; load only what a task needs | One workflow 150,000 → 2,000 tokens (−98.7%) | ⬜ |
| <a id="e-18"></a>E-18 | [Beyond permission prompts](https://www.anthropic.com/research/claude-code-sandboxing) (2025-10-20) | OS-level filesystem + network isolation for shell commands | Permission prompts −84% | ⬜ sandbox not enabled |
| <a id="e-19"></a>E-19 | [Agent Skills](https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills) (2025-10-16) | Evaluate first, then build skills to close observed gaps | No measurement | ✅ skills, on-demand loading |
| <a id="e-20"></a>E-20 | [Effective context engineering](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) (2025-09-29) | Smallest set of high-signal tokens; subagents return 1–2K-token summaries | No benchmark | ✅ context ready gate, subagent-gateway |
| <a id="e-21"></a>E-21 | [A postmortem of three recent issues](https://www.anthropic.com/research/a-postmortem-of-three-recent-issues) (2025-09-17) | Run quality evals continuously on production | A routing bug reached 16% of requests at its worst hour, ~30% of Claude Code users | ✅ eslint + burgee control bands; ⬜ others |
| <a id="e-22"></a>E-22 | [Writing effective tools for agents](https://www.anthropic.com/research/writing-tools-for-agents) (2025-09-11) | Prototype a tool, iterate against held-out evals; concise responses | Concise response 72 vs 206 tokens (~⅓) | 🟡 burgee `--json` / MCP output |
| <a id="e-23"></a>E-23 | [Desktop Extensions](https://www.anthropic.com/research/desktop-extensions) (2025-06-26) | Bundle an MCP server as one `.mcpb` | No measurement | — |
| <a id="e-24"></a>E-24 | [Confidential inference via trusted VMs](https://www.anthropic.com/research/confidential-inference-trusted-vms) (2025-06-18) | Attestation-gated key release | No measurement | — |
| <a id="e-25"></a>E-25 | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) (living doc) | Give Claude a pass/fail check; enforce must-never rules with hooks, not prose; CLAUDE.md under 200 lines | No measurement | ✅ context budget, rule 2, hooks |
| <a id="e-26"></a>E-26 | [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) (2025-06-13) | Parallel subagents with own context; budget tokens | +90.2% over single-agent Opus 4 on internal eval; token use explains 80% of variance; ~15× the tokens of chat | ✅ subagent share tracked by the scorecard |
| <a id="e-27"></a>E-27 | [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents) (2024-12-19) | Simplest design that works; add complexity when measured | No measurement | ✅ rule 4, ponytail |
| <a id="e-28"></a>E-28 | [Contextual retrieval](https://www.anthropic.com/news/contextual-retrieval) (2024-09-19) | Contextual chunks; prompt caching for repeated context | Retrieval failures −67% with reranking; caching: latency >2× lower, cost up to 90% lower (no method given) | ✅ cache hit tracked by the scorecard |
| <a id="e-29"></a>E-29 | [The "think" tool](https://www.anthropic.com/engineering/claude-think-tool) (2025-03-20) | A think tool for policy-heavy tool chains | τ-Bench airline 0.370 → 0.570 (+54%) | — (extended thinking now preferred) |
| <a id="e-30"></a>E-30 | [SWE-bench Verified with Claude 3.5 Sonnet](https://www.anthropic.com/engineering/swe-bench-sonnet) (2025-01-06) | Minimal scaffolding; error-proof tools (absolute paths) | 49% vs prior SOTA 45% | 🟡 |
| <a id="e-31"></a>E-31 | [Getting started with loops](https://claude.com/resources/articles/getting-started-with-loops) (2026) | Four loop kinds (turn-, goal-, time-based, proactive); a deterministic stop condition; a fresh-context reviewer; the cheapest model that does the job; no routine faster than what it watches changes | No measurement | ✅ [LOOPS.md](LOOPS.md), `next.mjs` is the stop condition |
| <a id="e-32"></a>E-32 | [Measuring agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy) (2026) | Design for monitoring and intervention, not per-action approval; keep approval for irreversible actions | 99.9th-percentile turn rose from <25 to >45 min; auto-approve ~20% of sessions for new users → >40% by 750 sessions; 0.8% of tool calls irreversible | ✅ gates only at Design→Build and Deploy (rule 3) |
| <a id="e-33"></a>E-33 | [The path to an AI-native SDLC](https://claude.com/resources/articles/the-path-to-an-ai-native-sdlc-where-and-how-to-start) (2026-12-17) | One speed and one quality metric; find the longest-wait stage; shadow mode before automation; compare to baseline after 30 days; sandbox and limits before autonomy | Sandbox cut permission prompts 84%; Claude Code merged PRs more than doubled Jun–Sep while reverts fell >40% (Anthropic internal; no method stated) | ✅ stages, scorecard, [BASELINE-2026-11-25.md](BASELINE-2026-11-25.md); 🟡 no revert-rate metric or shadow mode |
| <a id="e-34"></a>E-34 | [How the Claude Code team uses Artifacts](https://claude.com/resources/articles/how-the-claude-code-team-uses-artifacts) (2026-12-16) | Ask how long an artifact stays relevant: ephemeral or living; living ones get an owner and a scheduled refresh | No measurement (100MB stored-data cap is a product limit) | 🟡 `intent.md` / `spec.md` are living; no ephemeral-vs-living rule |
| <a id="e-35"></a>E-35 | [Evidence from scaling agents at Anthropic](https://www.anthropic.com/institute/scaling-agents) (2026-12-15) | Traceable agent identity; deny-by-default network gateway; agents check each other to cut human review; fit a team scaling factor λ | Agents authored >90% of merged main-codebase changes; 20,000 sampled sessions/month rated by a model; λ 0.38–0.91 across 14 internal tests; ~75% of agent changes vs 85% of human still in place after a month | 🟡 checker loop ([E-9](#e-9)); ⬜ no λ measurement, sandbox off |
| <a id="e-36"></a>E-36 | [The political economy of multi-agent governance](https://www.anthropic.com/research/multi-agent-governance) (2026-12-09) | Short written rules and a named owner per task; cap, sunset or make costly the creation of rules | Urgent fixes merged in 10 min: 20% control vs 100% with written rules (Opus 5.5, 50 agents, 8 simulated hours); named turn fixed free-riding 24.5% → 100% (Sonnet 5.5, teams of 8) | 🟡 one owner per loop in [LOOPS.md](LOOPS.md); ⬜ no cap on the rulebook |
| <a id="e-37"></a>E-37 | [Containing AI agents with honeytokens](https://www.anthropic.com/research/honeytokens) (2026-12-03) | Plant refusal-string tokens where agents must not go; echo them in errors | Stopped 1,209 of 1,294 sandbox escapes (93%) over 1,753 replayed sessions, 26 environments | ⬜ not adopted |
| <a id="e-38"></a>E-38 | [Understanding the business value of Claude Code](https://claude.com/resources/articles/understanding-the-business-value-of-claude-code) (2026-12-03) | Measure your own results; keep product, prioritisation and compliance decisions with people | 46.7% reported time saving; IDC brief sponsored by Anthropic, 4 US organisations, interviews Q1–Q2 2026 (self-reported, selection not explained) | 🟡 own scorecard; treat the number as guidance |
| <a id="e-39"></a>E-39 | [Building agents: when to fold subagents into your main agent loop](https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop) (2026-10-22) | One loop with skills before subagents; split by context; tool definitions under ~30–50; shared eval set, tasks run more than once | Single loop ~2x faster for one customer (no sample size); Claude Code system prompt cut >80% | ✅ rule 4, skills; 🟡 no shared eval run twice |

## Measured on our repos

Anthropic's numbers are for Anthropic's workloads. Ours are in the scorecard. A practice is
"proven here" only when a before/after scorecard run shows it.

| Change | Before | After |
| :-- | :-- | :-- |
| Baseline, 2026-11-25 | see [BASELINE-2026-11-25.md](BASELINE-2026-11-25.md) | — |

## Gaps found (2026-12-21 review)

| Source | Practice we do not follow | Where it would apply |
| :-- | :-- | :-- |
| [E-33](#e-33) | Pair a speed metric with a regression rate (reverted PRs / merged PRs); shadow mode before automating an agent; 30-day compare to baseline | scorecard in [BASELINE-2026-11-25.md](BASELINE-2026-11-25.md); [LOOPS.md](LOOPS.md) rollout |
| [E-33](#e-33) | Build eval set from incidents, reverts and review comments | `.sdlc/checklist.yaml` |
| [E-35](#e-35) | Deny-by-default network for agent sandboxes | cloud routine environments; same gap as [E-18](#e-18) |
| [E-36](#e-36) | Cap or sunset the rulebook | `REVIEW.md` / `CLAUDE.md` growth |
| [E-37](#e-37) | Honeytokens as tripwires outside the allowed scope | `.claude/hooks/guard-bash.mjs` |
| [E-39](#e-39) | Run every eval task more than once; tool definitions under ~30–50 | harness audit |

## Unread (2026-12-21 review)

- [Rethinking Claude Code best practices](https://claude.dev/blog/rethinking-claude-code-best-practices/) (2026-12-16): host `claude.dev` not reachable from the review environment.
- Seen on the listings but not read this run (cap of 8): How to evaluate new models; How Block orchestrates Claude Fable across thousands of pull requests; Can coding agents accelerate social science?; Working with AI.
