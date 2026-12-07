# Design — npm.interlace.tools

Intent: [`intent.md`](./intent.md). Terms: [`glossary.md`](./glossary.md). **Status:** draft.

---

## Requirements

### Data

- **R1** The core returns Downloads for any Window from 2015-01-10 to yesterday (UTC). It
  splits a Window over 18 months into sequential calls, batches unscoped Packages 128 to a bulk
  call, and fetches Scoped Packages one by one.
- **R2** A Window is whole UTC days. If the newest day has not landed, the Trend ends at the
  last day that has, and the page says so. A missing day is shown as a gap, never as 0.
- **R3** A Portfolio is every result of `maintainer:<user>` search, paged 250 at a time until a
  page returns fewer.
- **R4** Adoption comes only from ecosyste.ms Dependents and Dependent repos. When neither the
  Snapshot nor a live call has the number, the page shows "unavailable" with the reason, never 0.
- **R5** Bundle size is for a named Version, `latest` by default, from Bundlephobia. A Package
  Bundlephobia cannot build shows its error message.
- **R6** AI-docs coverage comes from the Snapshot only. A Package outside the Watchlist shows
  "not in snapshot", with a link to its Context7 search.
- **R7** Every number carries a Source (API plus fetch time). The site shows it in each
  `chart-frame` footer; `--json` puts it in a `source` field next to the value.

### Pages

- **R8** `/compare?p=<a>,<b>[,…]` compares 2 to 8 Packages (also `&w=1y|3y|all`). A static export
  cannot take unknown path params, so the page lives at one path and the Packages in the query
  string; the URL is still the whole state, so a link reproduces the view. v1 shows weekly
  Downloads, a Normalized (% of peak) toggle, show/hide chips, auto log scale past a 100x spread,
  a table and CSV of the same numbers, and a side-by-side facts table. Plain `scale="log"` was
  added to `@interlace/ui` `time-series` for it.
- **R8a (UX redesign, 2026-12-06)** Windows are `1w|1m|3m|6m|1y|3y|all` on every page. 1w, 1m
  and 3m draw daily points; longer windows draw complete weeks. Headline stats always come from
  at least ten complete weeks, so a short window fetches 76 days. Charts are `@interlace/ui`
  `charts/xy-chart` (`AreaChart`, `BarChart`): crosshair and tooltip on hover, arrow-key readout,
  legend buttons that hide a series, tweened transitions that stop under
  `prefers-reduced-motion`. Headline numbers are `StatGroup` cards. The home page shows a live
  react vs vue vs svelte chart, count-up totals and example cards with sparklines, and forwards
  `/?q=<names>` to the page `searchTarget` names.
- **R9** `/package?name=<name>` shows header facts, the Downloads Trend, Release cadence, Bundle
  size, Maintainers and links. Follow-ups, not v1: the daily snapshot Trend (npm-stat), Bundle
  size by dependency, AI-docs coverage (Context7: the page says "coming with the daily
  snapshot" and does not call it) and similar Packages.
- **R10** `/author?name=<npm-user>` shows the Portfolio of current Maintainer Packages, the summed
  Downloads Trend and a table of top Packages. Follow-up: the Trend stacked by Package, Share
  and total Adoption.
- **R11** `/github?user=<login>` shows the profile, own repositories by stars and recent public
  activity by week (no token in v1; GitHub keeps about 90 days and 300 events). Follow-up:
  Contributions per day for the last year, which needs a token.
- **R12** Every chart has a table view and a CSV download (rule 6), through `chart-frame`.

### People

- **R13** A Maintainer and a GitHub profile become one Person only when one of these holds:
  the npm user and the GitHub login are the same string **and** at least one Portfolio Package's
  `repository` URL is under that GitHub login; or the Watchlist names the pair. A name match
  alone links nothing. The `/author` page shows the link and why it was made.
- **R14** A GitHub token the visitor pastes is stored in `localStorage` under one key, sent only
  to `api.github.com`, and can be cleared with one button. The site works without it.

### CLI

- **R15** `npm-insights compare|package|author|github` print a table by default, and the same
  data with `--json`, whose shape `--schema` prints. Field names are the glossary terms in
  camelCase.

### UI

- **R16** The site imports UI only from `@interlace/ui`. Anything missing is added to
  `packages/ui` first (Design § 1), with a story, 100% coverage on `src/charts`, and a table
  projection.

## Design

### Decisions on the hard questions

These were open in planning. Each is decided here, with the reason, so Build does not reopen
them.

| Question                                                                   | Decision                                                                                                                                                                                                       | Why                                                                                                                                                                   |
| :------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Package changed hands: whose author trend does its history count toward? | The **current** Maintainers' Portfolio, its whole history. Each Version's Publisher is listed on `/package`.                                                                                                   | npm search can only answer "maintains now". Splitting history by Publisher needs every Version of every Package, which is the slow path we would build only if asked. |
| Downloads include CI and mirrors: is "trending" noise?                     | Labelled "Downloads", never "users". The default view is weekly sums, which removes the weekend dip. Adoption sits next to it as the second opinion.                                                           | No public source separates human installs. Saying so is the honest version.                                                                                           |
| How are Packages of very different size compared?                          | A log scale toggle and a Normalized view (each series as % of its own peak). The default is linear, switched to log automatically when the largest series is over 100x the smallest; the toggle stays visible. | npmtrends' biggest flaw: a small Package is a flat line next to `react`.                                                                                              |
| ecosyste.ms rate limit (300 an hour anonymous)                             | Watchlist from the Snapshot; others live, one call per page view, cached in `sessionStorage` for the session. A `429` shows "unavailable, try later".                                                          | Keeps the site static and honest about missing data.                                                                                                                  |
| Context7 has no CORS                                                       | Snapshot only (R6).                                                                                                                                                                                            | A proxy would be a service (rule 1).                                                                                                                                  |
| GitHub contribution calendar needs a token                                 | Paste-your-own (R14); the Snapshot covers Watchlist People with a repo-scoped Actions token.                                                                                                                   | Same reason.                                                                                                                                                          |
| Linking npm and GitHub identities                                          | Evidence only (R13).                                                                                                                                                                                           | A wrong link puts someone's work under another person's name.                                                                                                         |
| How many Packages on one chart?                                            | 8 at most. `time-series` already moves series past its drawing limit into the table.                                                                                                                           | Past 8, lines stop being distinguishable.                                                                                                                             |
| Product and CLI name                                                       | `npm-insights` (package), `npm.interlace.tools` (site).                                                                                                                                                        | Says what it is. Renaming before publish costs one find-and-replace.                                                                                                  |
| CLI framework                                                              | `node:util.parseArgs`.                                                                                                                                                                                         | Rule 2. burgee would add a dependency before the CLI has more than four commands.                                                                                     |

### 1. Interlace UI first

What exists on `main` and is used as is: `time-series` (`points`, `compare`, `annotations`,
range selection), `sparkline`, `delta`, `share-chart`, `metric-table`, `series-table`,
`chart-frame`, `distribution`; primitives `combobox` (multiple), `tabs`, `toggle`, `tooltip`,
`badge`, `grade-badge`, `meter`, `skeleton`, `data-state`; patterns `data-table`, `stat-group`,
`stat-card`, `empty-state`, `error-fallback`, `app-shell`, `topbar`; template `stats-template`.

What is missing, built in this order, each in `packages/ui/src/charts/` with a story in
`apps/storybook` and a changeset:

1. **`time-series` options:** `scale: 'linear' | 'log'` (log needs positive values; zero days
   are drawn as gaps and listed in the table), `normalize: 'peak'`, and a legend that toggles
   series on and off by click and keyboard. The table always lists every series.
2. **`stacked-area`:** series stacked over time with the same axis, readout, range selection
   and table as `time-series`, sharing `scale.ts`. Used for the Portfolio Trend.
3. **`calendar-heatmap`:** one cell per day, 53 weeks by 7 days, 5 shades from the viz tokens
   (no new hues, ADR-0011), arrow-key navigation reading each day, a table projection by week.
   Used for Contributions.
4. **`package-picker` pattern:** `combobox` (multiple) wired to npm search with debounce,
   showing each result's weekly Downloads; up to 8 picks, each removable. Used on `/compare`
   and in the top bar.

### 2. `packages/npm-insights`

```text
packages/npm-insights/
  src/
    window.ts          Window parsing and 18-month splitting (R1, R2)
    downloads.ts       point/range/bulk calls (R1)
    registry.ts        package metadata, search, Portfolio paging (R3)
    adoption.ts        ecosyste.ms (R4)
    footprint.ts       Bundlephobia (R5)
    agent-readiness.ts Context7 Snapshot reader (R6)
    contribution.ts    GitHub REST events and GraphQL calendar (R11)
    person.ts          the linking rule (R13)
    source.ts          the Source record attached to every value (R7)
    cli.ts             parseArgs, table, --json, --schema (R15)
  scripts/
    parity.mjs         numbers vs raw npm API for 5 Packages
    snapshot.mjs       writes apps/npm/public/snapshot/<date>.json for the Watchlist
  __tests__/           vitest on recorded fixtures; no network in tests
```

Every call takes `fetch` as a parameter, so tests pass a fixture-backed `fetch` and the site
passes the browser's.

### 3. `apps/npm`

Next 16 with `output: "export"`. Pages render a shell at build time and fetch in the browser;
Watchlist pages also get build-time data from the Snapshot, so they show numbers before any
call. Routes as in R8–R11, laid out with `stats-template`.

### 4. Snapshot workflow

`.github/workflows/npm-insights-snapshot.yml`, daily at 06:00 UTC and on `workflow_dispatch`:
runs `snapshot.mjs`, commits the JSON to a branch and opens an auto-merging PR, which triggers
the Vercel deploy.

### Order

1. UI gaps (Design § 1), one PR per component.
2. Core and CLI (§ 2), with `parity.mjs`.
3. Site (§ 3).
4. Snapshot workflow (§ 4).
5. Deploy gate: Vercel URL, then the domain.

## Verification

- `npm test -w @interlace/ui` covers the new components at 100% (`src/charts` threshold).
- `npm test -w packages/npm-insights`: each R1–R7 and R13 has a named test in
  `packages/npm-insights/__tests__/`, for example `window.test.ts` splits a 2015–2026 Window
  into calls of 18 months or less, and `person.test.ts` refuses a name-only match.
- `node packages/npm-insights/scripts/parity.mjs` compares the core with the raw API.
- `npx playwright test -c apps/npm` opens the four routes from the intent with no console error.

**Check:** `npm test -w @interlace/ui && npm test -w packages/npm-insights && node packages/npm-insights/scripts/parity.mjs && npm run build -w apps/npm && npx playwright test -c apps/npm`

## Rejected alternatives

- **A hosted API that proxies and caches every source.** Simplest for CORS and rate limits, and
  it would be a service with a monthly bill (rule 1).
- **Recharts, already declared in `apps/landing`.** Unused there, and the rule is Interlace UI
  only; gaps go into `@interlace/ui` where every site gets them.
- **Scraping npmjs.com for Dependents.** Fragile, against the site's terms, and ecosyste.ms
  already publishes the count.
- **Matching npm and GitHub accounts by display name.** Fast, and wrong often enough to put one
  person's work under another's name.
- **Counting Downloads as users or "installs".** No source supports it.

## Out of scope

- Historical Dependents (a trend of Adoption over time): ecosyste.ms serves current counts only;
  the Snapshot builds this history from its first run onward.
- Other registries (PyPI, crates.io).
- Accounts, saved comparisons, alerts.
- Security advisories per Package. A natural next intent, through the Interlace ESLint work.
