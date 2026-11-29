# Token tools: benchmark and evidence record, 2026-11-29

Each tool in [TOKEN-TOOLS.md](../../TOKEN-TOOLS.md) we adopted or dropped has a section here. A
section gives the decision, what we measured and how, the raw numbers, the checks we ran on the
measurement, and where Anthropic stands on the tool, quoted from the primary source and linked.
Tiers are defined in [TOKEN-TOOLS.md](../../TOKEN-TOOLS.md#endorsement-tiers).

Files in this folder:

| Path                                         | What it is                                                                                       |
| :------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| [code-navigation/](code-navigation/)         | The A/B/L bench: `run.sh`, `tasks.txt`, `tally.mjs`, the plugin copy used for arm L, raw results |
| [headroom/runs.jsonl](headroom/runs.jsonl)   | Usage and cost of the four Headroom A/B runs, taken from `claude -p --output-format json`        |
| [bash-tally/tally.mjs](bash-tally/tally.mjs) | Per-tool `tool_result` sizes over 14 days of `~/.claude/projects/**/*.jsonl`                     |

## Code-navigation bench (typescript-lsp, CodeGraph)

**Setup.** Repo: burgee at `c1a0709453`. Claude Code 2.1.325, model `claude-sonnet-5-5`,
`claude -p` with `--disallowedTools Agent --strict-mcp-config` so no subagent or stray MCP server
can do the work. 7 tasks from [tasks.txt](code-navigation/tasks.txt), 2 runs each: tasks 1–4 are
_lookup_ (8 runs per arm), tasks 5–7 are _explore_ (6 runs per arm). Each run has a 900 s timeout.

**Arms.**

- **A**: no MCP, no plugin: Grep, Glob, Read, Bash.
- **B**: the CodeGraph MCP server, pinned as in hookset's `stations.json`.
- **L**: the `typescript-lsp` plugin loaded with `--plugin-dir`
  ([typescript-lsp-plugin/](code-navigation/typescript-lsp-plugin/)). Its `.lsp.json` matches
  `lspServers` in the
  [official plugin](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/typescript-lsp).

**Run it:**

```bash
bash code-navigation/run.sh A   # then B, then L; each writes out-<arm>-<task>-<rep>.jsonl
node code-navigation/tally.mjs  # sums tool calls, cost and wall time per arm and task kind
```

**Results**, every run as recorded ([results-2026-11-29-raw.json](code-navigation/results-2026-11-29-raw.json)):

| Arm                | Kind    | Runs | Grep | Read | CodeGraph | LSP | Tool calls |  Cost | Wall time |
| :----------------- | :------ | ---: | ---: | ---: | --------: | --: | ---------: | ----: | --------: |
| A                  | explore |    6 |   30 |   14 |         0 |   0 |         50 | $1.24 |     356 s |
| A                  | lookup  |    8 |   17 |    5 |         0 |   0 |         23 | $0.99 |     179 s |
| B                  | explore |    6 |    8 |    3 |        11 |   0 |         22 | $1.26 |     186 s |
| B                  | lookup  |    8 |   17 |    4 |        10 |   0 |         33 | $1.44 |     252 s |
| L                  | explore |    6 |   40 |   12 |         0 |   0 |         60 | $1.31 |     367 s |
| L                  | lookup  |    8 |   17 |    7 |         0 |   0 |         25 | $1.00 |     135 s |
| B, valid runs only | lookup  |    7 |   16 |    3 |        10 |   0 |         30 | $1.32 |     235 s |

Totals: **A $2.23, B $2.70 (+21%), L $2.31 (+4%)**. The last row is what `tally.mjs` now prints
([results-2026-11-29.json](code-navigation/results-2026-11-29.json)): it leaves out the one run
whose CodeGraph server failed to start (check 2). Comparing like for like, with task 1 rep 1
dropped from every arm: A $2.02, B $2.58 (+28%), L $2.10.

An earlier run on 2026-11-25 (burgee `35c30ec`, CodeGraph 1.6.4, kept in
[results.json](code-navigation/results.json)) points the same way. Explore: A 57 calls, $1.18;
B 34 calls, $1.23. Lookup over 12 runs: A 35 calls, $1.22; B 35 calls, $1.71. A third arm, C,
blocked grep with a hook to force CodeGraph: 44 calls, $1.78.

**Checks on the measurement:**

1. In every L run the init event listed the `LSP` tool, so the plugin loaded. A zero call count
   means the model chose not to call it, not that the tool was missing.
2. **One B run is invalid.** In `out-B-1-1` the init event reports
   `{"name":"codegraph","status":"failed"}`, so that run worked without CodeGraph. The other 13
   B runs show the server `connected`, and each called it 1–3 times. Dropping task 1 rep 1 from
   every arm gives A $2.02, B $2.58 (**+28%**), L $2.10. The failed run made CodeGraph look
   cheaper, so excluding it strengthens the decision. `tally.mjs` now leaves out, and names on
   stderr, any run whose init event shows an MCP server that is not `connected`. Run on the
   2026-11-29 transcripts it prints `out-B-1-1.jsonl: codegraph failed`; the previous version
   counted that run.
3. `--strict-mcp-config` and `--disallowedTools Agent` were set in all three arms, so no arm
   could hand the reading to a subagent and none was charged for another arm's servers.
4. Two dates, two burgee commits, two CodeGraph versions: CodeGraph was dearer than plain search
   both times, by +21% (2026-11-29) and +23% (2026-11-25).
5. Limits: 2 runs per task is a small sample, and every task is read-only. The bench cannot see
   what the LSP plugin is for, which is type errors reported right after an edit.

### typescript-lsp: ✅ adopt

**Why.** Anthropic authors the plugin and its cost docs recommend code-intelligence plugins. It
costs nothing measurable when it isn't used: L spent $2.31 against A's $2.23, with n=2 per task
and no variance estimate, and called `LSP` 0 times. We adopt it for the post-edit diagnostics the docs
describe. This bench does not show it as a search tool.

**Tier: T1.**

- [Code intelligence plugins](https://code.claude.com/docs/en/plugins/code-intelligence#install-a-code-intelligence-plugin):
  "Anthropic maintains every plugin in the table except `liquid-lsp`."
- [Manage costs: Install code intelligence plugins for typed languages](https://code.claude.com/docs/en/costs#install-code-intelligence-plugins-for-typed-languages)
  is a heading of its own in Anthropic's cost guide.
- Source: [anthropics/claude-plugins-official/plugins/typescript-lsp](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/typescript-lsp);
  its `plugin.json` names the author "Anthropic".

### CodeGraph MCP: ❌ drop from defaults

**Why.** CodeGraph made explore tasks faster (186 s vs 356 s, 22 tool calls vs 50) for the same
money ($1.26 vs $1.24). On lookup tasks it cost 45% more ($1.44 vs $0.99): it adds calls on top of
grep instead of replacing them (17 grep calls in both arms). Overall it cost 21% more, or 28% more
with the invalid run left out of every arm, and has no Anthropic source. A repo keeps it only if its own run of this bench shows a win.

**Tier: None.** We searched anthropic.com/engineering, claude.com/blog, code.claude.com/docs and
the [anthropics GitHub org](https://github.com/anthropics) and found no mention.

## Headroom proxy: ❌ dropped

**Setup.** The same `claude -p` prompt (summarise git history with `git log --stat`), model
`claude-sonnet-5-5`, `--max-turns 8`, 2 runs per arm, both arms run at the same time. Arm A went
straight to `https://api.anthropic.com`. Arm B went through Headroom with
`ANTHROPIC_BASE_URL=http://127.0.0.1:8787`.

**Results** ([runs.jsonl](headroom/runs.jsonl)):

| Run | Arm      | Turns |    Cost | Wall time | Cache read | Cache write |
| :-- | :------- | ----: | ------: | --------: | ---------: | ----------: |
| A1  | direct   |     3 | $0.2926 |   130.5 s |    123,398 |      66,405 |
| A2  | direct   |     4 | $0.2916 |   108.8 s |    186,061 |      64,049 |
| B1  | Headroom |     2 | $0.2752 |    59.2 s |     61,592 |      64,415 |
| B2  | Headroom |     3 | $0.2826 |   135.2 s |    121,024 |      64,706 |

The proxy's own `headroom_stats` for the session: average compression 1.2%, best 1.3%
(36,541 → 36,079 tokens), 1,386 tokens removed in total, reported saving **$0.00 (0.0%)**.

**Checks on the measurement:**

1. B is 4% cheaper, but the cost follows the number of turns (2–3 vs 3–4), not compression. Cache
   writes are the same in both arms (~64–66K), and those would fall if the proxy were shrinking
   the prompt.
2. The proxy's own counter, which sees every request, puts the saving at 1.2% of tokens and $0.00.
3. Limit: 2 runs per arm. A larger run would not change the decision, since at 1.2% compression
   the proxy cannot pay for the extra process it adds.

**Tier: None.** The same search found no Anthropic source.

## Settings we kept: evidence and sources

These are Anthropic features, not third-party tools. We measured only what our own data could
show.

### BASH_MAX_OUTPUT_LENGTH=15000: ✅ on

**Measured** with [tally.mjs](bash-tally/tally.mjs) over 14 days of transcripts: 257,395 Bash
Bash results, p99 15,090 chars, 2,611 over 15K. Transcripts store output after the cap is
applied, so a p99 just above 15,000 is the cap plus its truncation notice, and how much the cap
saves is not measurable here: that needs the pre-cap size. The tally does not dedupe by uuid, so
subagent and resumed transcripts may count a call twice. We keep the setting on the T1 docs alone.

```bash
node bash-tally/tally.mjs   # prints p50/p95/p99 and counts over 10K/15K/30K per tool
```

**Tier: T1 (a documented setting; Anthropic does not recommend a value).**
[Environment variables](https://code.claude.com/docs/en/env-vars#variables): "(default: 30000;
maximum: 150000)".

### Auto-compact at 200K: ✅ on

**Measured:** one 1M-context session and its subagents spent ~12 of 20 weekly-quota points, 96%
of it re-reading history (transcript tally, 2026-11-29).

**Tier: T1.**

- [Manage costs: Reduce token usage](https://code.claude.com/docs/en/costs#reduce-token-usage):
  "auto-compaction, which summarizes conversation history when approaching context limits".
- [Environment variables](https://code.claude.com/docs/en/env-vars#variables), on
  `CLAUDE_CODE_AUTO_COMPACT_WINDOW`: "a token count of `100000` or more".

### Tool Search: ✅ on

**Not measured here.** It is on by default.

**Tier: T2 and T1.**

- [Advanced tool use](https://www.anthropic.com/engineering/advanced-tool-use#tool-search-tool):
  "This represents an 85% reduction in token usage while maintaining access to your full tool
  library."
- [Manage costs: Reduce MCP server overhead](https://code.claude.com/docs/en/costs#reduce-mcp-server-overhead):
  "MCP tool definitions are deferred by default, so only tool names and server instructions enter
  context until Claude uses a specific tool."

### Subagents for reading: ✅ on

**Not yet A/B'd.**

**Tier: T1.**
[Manage costs: Delegate verbose operations to subagents](https://code.claude.com/docs/en/costs#delegate-verbose-operations-to-subagents):
"Delegate these to subagents so the verbose output stays in the subagent's context while only a
summary returns to your main conversation."

### Output-trimming hooks (RTK, guard-bash): ✅ on

**Measured** per machine with `rtk gain`.

**Tier: T1 for the practice; None for RTK itself.**
[Manage costs: Offload processing to hooks and skills](https://code.claude.com/docs/en/costs#offload-processing-to-hooks-and-skills):
"Custom hooks can preprocess data before Claude sees it." The page's example is a PreToolUse hook
that keeps only the last 100 lines of output.

### Prompt caching: ✅ automatic

**Tier: T1.**
[Prompt caching: Pricing](https://platform.claude.com/docs/en/build-with-claude/prompt-caching#pricing):
"Cache read tokens are 0.1 times the base input tokens price". Five-minute cache writes cost
1.25×.

## Not adopted, not benchmarked

| Tool         | Why not                                                                                       | Tier                                                | Source                                                                                                                                                                                        |
| :----------- | :-------------------------------------------------------------------------------------------- | :-------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context7 MCP | The only number is the vendor's own (36.8%), and few of our tasks need fresh third-party docs | Listed: in the marketplace, "Maintained by Upstash" | [marketplace entry](https://github.com/anthropics/claude-plugins-official/tree/main/external_plugins/context7), [vendor benchmark](https://upstash.com/blog/context7-vs-web-search-benchmark) |
| Serena MCP   | Overlaps typescript-lsp, which is T1                                                          | Listed: under `external_plugins`, no author named   | [listing](https://claude.com/plugins/serena)                                                                                                                                                  |

Either one moves to a bench run only if Anthropic raises its tier, or a task here shows a need
that search and the LSP plugin miss.
