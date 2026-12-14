# Intent: agent-facing layouts

## Problem

A **Consumer** building a developer or agent product today cannot assemble the page that Vercel,
Clerk, Port, Claude Code and Codex ship. The **Registry** serves 13 **Templates**
(`registry:block`), 14 **Blocks** and about 80 patterns, but none of them shows an agent at work or
puts the install command first:

- No block renders an agent run: step lines, live status, changed files and diff counts. Claude
  Code ([claude.com/product/claude-code](https://claude.com/product/claude-code)), Codex
  ([openai.com/codex](https://openai.com/codex/)) and Contour ([usecontour.ai](https://usecontour.ai/))
  all lead with one.
- `code-window` is static. There is no terminal replay, and no hero whose primary action is a copyable
  `npx` command. Five of ten pages read across Vercel, Clerk, Geist and Port expose an agent entry
  point (install command, agent prompt, `.md`/`llms.txt`).
- `docs-page-template` has no "Copy page as Markdown" or "Open in Claude/ChatGPT" action, and pages
  have no `.md` twin. Port's docs and Geist ship both.
- `landing-template` has no slot for a logo strip or a metrics band, the two proof sections that follow
  the hero on Clerk, Port and Vercel.

Evidence: `git show origin/main:apps/registry/public/r/registry.json` lists the 13 templates; none of
`agent-run`, `terminal-replay`, `diff-panel`, `install-hero`, `logo-strip`, `metric-band`,
`page-actions` exists.

## Outcome

1. The **Registry** serves seven new items: `agent-run`, `terminal-replay`, `diff-panel`,
   `install-hero`, `logo-strip`, `metric-band` (**Blocks**) and `page-actions` (**Primitive**).
   `node apps/registry/build-registry.mjs --check` passes and lists them.
2. A new **Template**, `devtool-landing-template`, composes them in the order the research found:
   announcement banner, install hero, logo strip, agent run, feature grid, metric band, testimonials,
   pricing with a free tier, FAQ, CTA.
3. `docs-page-template` renders `page-actions`. Every docs page on ds.interlace.tools answers
   `GET <page>.md` with its Markdown.
4. Every new animated piece meets MOTION_PHILOSOPHY: entry ≤ 200ms, stagger total ≤ 150ms, and
   none under `prefers-reduced-motion: reduce`. A **Lock test** holds this.
5. Every new item has a story, so the nightly Lost Pixel CQ run covers it.

## Out of scope

- A separate design language. The new pieces use the existing **Token layers** and violet brand.
- Copying any one site's look. The research is patterns, not visuals; no screenshots or assets are
  reproduced.
- Orion. Which product is meant is unclear; add it when the URL is known.
- Live data. `agent-run` and `terminal-replay` play a scripted transcript passed as props.
- Analytics on activation events. That belongs to ANALYTICS_PHILOSOPHY and a later intent.

## Domain terms

**Registry**, **Consumer**, **Primitive**, **Block**, **Token layer**, **Lock test**, **Philosophy**
(existing). New: **Template**, added to `GLOSSARY.md` in this PR.
