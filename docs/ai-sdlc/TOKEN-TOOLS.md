# Token tools: what we run, why, and who vouches for it

Cost is steps × context size ([LOOPS.md](LOOPS.md#loops-stay-inside-the-quota)). Each row below
is a tool or setting that changes one of the two, kept only while a measurement or an Anthropic
recommendation holds it up. Too many tools cost context too: every MCP server and plugin adds
definitions, so a row with no evidence is removed, not kept "just in case".

## Endorsement tiers

| Tier | Means | Counts as proof? |
| :-- | :-- | :-- |
| **T1** | Anthropic's official docs tell you to use it, or Anthropic ships or authors it | Yes: adopt unless our measurement says otherwise |
| **T2** | Named, with a result, in Anthropic's [engineering blog](https://www.anthropic.com/engineering) | Yes, for the result it measured |
| **T3** | An Anthropic staff member names it in their own post or talk | A reason to measure, not to adopt |
| **Listed** | In the official plugin marketplace, written by a third party | No: the listing is not a recommendation |
| **None** | No Anthropic source found | Only our own measurement can justify it |

A tier comes from the primary source, never a third party's account of it. The
[`anthropic-watch`](skills/anthropic-watch/SKILL.md) skill rereads the sources weekly and
opens a draft PR when a tier changes.

## The register

Measured on this machine's transcripts and benches; dates are when we measured.

| Tool / setting | Status | Why we run it (or don't) | Our measurement | Tier | Source |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Tool Search (`ENABLE_TOOL_SEARCH`, deferred tool definitions) | ✅ on | MCP tool schemas load only when a task needs them | Not measured here | T2 (−85% tokens), T1 (default) | [advanced-tool-use](https://www.anthropic.com/engineering/advanced-tool-use), [costs](https://code.claude.com/docs/en/costs) |
| Auto-compact at 200K (`CLAUDE_CODE_AUTO_COMPACT_WINDOW=200000`) | ✅ on | One 1M-context session spent ~12 of 20 weekly-quota points, 96% re-reading history | 2026-11-29 tally | T1 | [costs](https://code.claude.com/docs/en/costs), [env-vars](https://code.claude.com/docs/en/env-vars) |
| `BASH_MAX_OUTPUT_LENGTH=15000` (default 30000) | ✅ on | p99 Bash output is 15,090 chars; the cap trims the 1% above it | 14 days, 257,395 calls: 2,611 over 15K, 14.9M chars cut | T1 documented setting, not a recommendation | [env-vars](https://code.claude.com/docs/en/env-vars) |
| Subagents for reading (`subagent-gateway`) | ✅ on | Verbose reads stay in the worker; only a capped summary returns | Not yet A/B'd | T1, T2 | [costs](https://code.claude.com/docs/en/costs), [E-20](EVIDENCE.md#e-20) |
| Output-trimming hooks (RTK rewrite, `guard-bash`) | ✅ on | Preprocess tool output before it enters context | `rtk gain` per machine | T1 for the practice (hooks that trim output); None for RTK itself | [costs](https://code.claude.com/docs/en/costs) |
| Prompt caching | ✅ automatic | Cache reads cost a tenth of a fresh read; switching model mid-session drops it | — | T1 | [E-28](EVIDENCE.md#e-28) |
| `typescript-lsp` code-intelligence plugin | ✅ adopt | T1, and free when idle: it cost the same as no tool. Its value is type errors right after an edit, which the bench's read-only tasks never exercise | 2026-11-29 bench, 7 tasks × 2 runs: `LSP` loaded in every run, **called 0 times**; $2.31 vs $2.23 baseline. It does not replace search on its own | T1 (Anthropic-authored; costs doc recommends code-intelligence plugins) | [code-intelligence](https://code.claude.com/docs/en/plugins/code-intelligence), [costs](https://code.claude.com/docs/en/costs) |
| CodeGraph MCP | ❌ drop from defaults | Costs more than plain grep and has no Anthropic source; keep only where a repo measures a win | Same bench: explore 22 calls vs 50 and 186 s vs 356 s at equal cost ($1.26 vs $1.24); lookup **+45%** ($1.44 vs $0.99). Total $2.70 vs $2.23 (+21%) | None | — |
| Headroom proxy | ❌ dropped | Compression saved 1.2% of a session ($0.01 of $0.83) | 2026-11-29 A/B, 2 runs per arm | None | — |
| Context7 MCP | ⬜ not adopted | Only number is the vendor's own (36.8%); no task here needs fresh third-party docs often | — | Listed (author Upstash) | [vendor benchmark](https://upstash.com/blog/context7-vs-web-search-benchmark) |
| Serena MCP | ⬜ not adopted | Overlaps the LSP plugin, which is T1 | — | Listed | — |

## Known sinks we have not fixed

- **Gmail MCP**: `search_threads` returned 49.6M chars across 9,944 calls in 14 days, and
  `list_labels` ~16K chars per call. Route mail through the `mcp-reader` subagent and narrow
  queries (`newer_than:`, `from:`) instead of listing.
- **Read**: 46.7M chars in 14 days, the second largest. Read with `offset`/`limit` when the part
  is known; this is what code-intelligence plugins replace for symbol lookups.

## Re-measure

```bash
npm run ai-sdlc:score   # context and token cost per repo
```

The transcript tally (per-tool `tool_result` size from `~/.claude/projects/**/*.jsonl`) and the
code-navigation bench (`packages/hookset/scripts/codegraph-bench` in burgee) are the two
instruments behind the numbers above.
