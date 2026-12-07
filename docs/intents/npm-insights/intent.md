# Intent — npm.interlace.tools: package, author and contributor trends in one static site

**Status:** draft · **Opened:** `2026-12-06` · **Owner:** `@ofri-peretz`

> Triggered by choosing between packages today: the answer is spread over five sites, and none
> of them answers "is this maintainer's work being adopted?". Terms used here are defined in
> [`glossary.md`](./glossary.md); the design is in [`spec.md`](./spec.md).

---

## What is wanted

One static site, `npm.interlace.tools`, and one CLI over the same core, that answer three
questions with numbers and their sources:

1. **Which package should I pick?** Compare up to 8 packages side by side: Downloads trend,
   Adoption, Bundle size, AI-docs coverage, release cadence and GitHub health.
2. **How is one package doing?** Its full Downloads history since 2015-01-10, Versions, Bundle
   size per Version, Dependents and AI-docs coverage, on one page.
3. **How is one person's work doing?** A Maintainer's Portfolio trend (Downloads, Share by
   package, Adoption) and, for a linked GitHub profile, the Contribution trend.

It draws on five sites, and copies the look of none of them:

| Site         | What it contributes                                            |
| :----------- | :------------------------------------------------------------- |
| npm-stat     | long single-package history with a free date range             |
| npmtrends    | several packages on one chart, a GitHub stats table            |
| Bundlephobia | minified and gzip size, size by dependency                     |
| npm.io       | one rich package page: metadata, Maintainers, similar packages |
| Context7     | AI-docs coverage: indexed or not, tokens, snippets, freshness  |

The reason to switch (rule 13), checked 2026-12-06: none of the five shows **author trends**,
**Adoption by Dependents** next to Downloads, or **AI-docs coverage** next to Bundle size.

## Why now

- The data is reachable from a static page. Checked 2026-12-06 with
  `curl -s -D - -H "Origin: https://example.com" <url>`: `api.npmjs.org/downloads`,
  `registry.npmjs.org/-/v1/search` (including `maintainer:`), `registry.npmjs.org/<pkg>` and
  `bundlephobia.com/api/size` all answer `access-control-allow-origin: *`. Context7's
  `/api/v1/search` sends no CORS header, and ecosyste.ms answered `429` on the first call, so
  those two go through a committed Snapshot.
- Interlace UI already ships 17 chart components on `main` (`packages/ui/src/charts/`), so the
  site is mostly composition. The gaps it needs are filled in the UI package first, where every
  other Interlace site gets them too.

## Affected users and systems

- **Callers:** a developer picking a dependency, an OSS maintainer tracking their own work, an
  AI agent asking through `--json` or MCP (rule 5).
- **New:** `packages/npm-insights` (core and CLI), `apps/npm` (static site), a daily Snapshot
  workflow.
- **Changed:** `@interlace/ui` gains `calendar-heatmap`, `stacked-area` and the `time-series`
  scale and toggle options listed in the spec, with stories.
- **Published numbers:** none of Interlace's existing claims move. The site's own numbers carry
  their source and date.

## Constraints

- **Packages, never services (rule 1).** No server and no database: a static export, browser
  calls to CORS-open APIs, and a committed Snapshot for the rest. No hosted proxy.
- **Zero external dependencies (rule 2)** in `packages/npm-insights`: `fetch` and `node:` only.
- **Interlace UI only.** The site composes `@interlace/ui` and nothing else for UI. A missing
  component is built in `packages/ui` first, with a story and 100% coverage on `src/charts`.
- **Every chart has a table (rule 6)** with a CSV download, through `chart-frame`.
- **No token leaves the browser.** A GitHub token the visitor pastes is stored in
  `localStorage` and sent only to `api.github.com`.
- **Downloads are never called users.** Wording on the site and in `--json` follows the
  glossary.

## Success criteria

- `node packages/npm-insights/scripts/parity.mjs` exits 0: for 5 named packages, every number
  the core returns equals the raw npm API response for the same window.
- `npm run build -w apps/npm` writes `apps/npm/out/` with no server output, and the Playwright
  smoke test opens `/compare?p=react,vue`, `/package?name=oxmutate`, `/author?name=ofriperetz` and
  `/github?user=ofri-peretz` with no console error.
- `npx npm-insights compare react vue --json | jq -e '.packages | length == 2'` exits 0.
- `npm test -w @interlace/ui` exits 0 with 100% coverage on `src/charts`, including the new
  components.
- The Snapshot workflow runs green on `workflow_dispatch` and commits a dated JSON file.
- The site is public at `npm.interlace.tools` (rule 11).

## Open questions

- Resolved 2026-12-06: Ofri owns `interlace.tools`, so `npm.interlace.tools` can be attached at the
  Deploy gate. Note the npm username is `ofriperetz`; the GitHub login is `ofri-peretz`.
