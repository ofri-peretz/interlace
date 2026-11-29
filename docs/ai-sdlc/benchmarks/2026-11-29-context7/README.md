# Context7 MCP: drop as a default (2026-11-29)

Verdict: **not adopted**. It is not a default and not a per-task tool, until a measurement here
shows a win.

## Anthropic tier: Listed

- Neither [code.claude.com](https://code.claude.com/docs/llms-full.txt) nor
  [anthropic.com/engineering](https://www.anthropic.com/engineering) mentions it.
- It is in the [official marketplace](https://github.com/anthropics/claude-plugins-official/blob/main/.claude-plugin/marketplace.json),
  author Upstash, tagged `community-managed`. Anthropic states it cannot verify third-party tools.
- The Anthropic-authored `claude-code-setup` plugin's
  [recommender skill](https://github.com/anthropics/claude-plugins-official/blob/main/plugins/claude-code-setup/skills/claude-automation-recommender/references/mcp-servers.md)
  suggests it for projects that use popular libraries. That is a plugin skill's text, not a doc
  and not a measured result, so it is at most T3 strength: a reason to measure, which we did.

## Other benchmarks

- [Upstash's own](https://upstash.com/blog/context7-vs-web-search-benchmark): −36.8% tokens and
  −34.6% cost against WebSearch. It does not measure answer quality.
- [Firecrawl DevDex](https://firecrawl.dev/benchmarks/devdex), from a vendor that ranks itself first:
  Context7 places 7th of 8 on overall Recall@10 (16.8%) and 2nd on docs-only (46.6%).

## Our A/B

Sonnet, 4 tasks × 2 runs per arm, 16 runs, $1.55. Arm A has WebSearch and WebFetch. Arm C adds
Context7 ([mcp-A.json](mcp-A.json), [mcp-C.json](mcp-C.json)). The tasks are in [tasks.txt](tasks.txt):
turbo 2.11 flags, vitest 5.1 defaults, Next 16, and eslint 10 `engines` and `eslint/config` exports.
Each answer was graded against the package's own `--help`, `.d.ts` or tarball.

| Arm            | Correct | Mean cost | Mean tool calls | Mean wall time |
| :------------- | :------ | :-------- | :-------------- | :------------- |
| A (web only)   | 8/8     | $0.099    | 3.1             | 8.5 s          |
| C (+ Context7) | 8/8     | $0.094    | 2.6             | 15.2 s         |

- Cost and tool calls are a wash at n=2.
- On the two tasks where Context7 was called, wall time roughly doubled (25 s vs 12 s). It had no
  index for turbo 2.11 or vitest 5.1, so the model fell back to live docs anyway.
- On the Next and eslint tasks it was never called. The model answered those from memory or from
  a tarball read, so those two tasks do not tell the arms apart.
- Two answers (`proxy.ts`, `cacheComponents`) rest on the grader's knowledge. All four runs
  agreed, but no fetched source confirmed them.

Raw numbers: [results.json](results.json). Re-run: [run.sh](run.sh), then [tally.mjs](tally.mjs).

## Context cost and risks

- Two tool definitions, ~5.5K characters (~1.4K tokens). Tool Search defers most of that.
- Prompt injection: ContextCrush (CVE-2026-75130) let community-submitted rules reach agents
  unsanitized. Upstash says it is patched and now screens that content, but community content
  remains an input.
- `npx -y @upstash/context7-mcp` is unpinned: every start pulls the latest release.

## What would change the verdict

A task set where the model's knowledge is stale and the library is in Context7's index, with the
web-only arm measurably wrong or slower. None of our recurring work is like that today.
