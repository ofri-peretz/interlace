# Spec: dev server, type-aware lint, coverage and browser tests

Builds on `../toolchain-benchmarks/spec.md`: same runner, pinned versions, CI job and rule that nothing
is published without a passing parity record. Versions below were read from npm on 2026-12-21 and are
pinned again when each step lands.

## Design

- Each new category is one file in `contenders/`, like the others. Lint stays one category and gains a
  second command set, `typed`, beside `repo`.
- Dev server and browser tests need a process that stays up, so they get one driver script each in
  `fixtures/`. The driver prints its timings; `run.mjs` reads them.
- Rejected: a separate `lint-typed` category. It would repeat every lint tool's version and text.

## Categories

| Category   | Incumbent                  | Contenders                                                         |
| ---------- | -------------------------- | ------------------------------------------------------------------ |
| `dev`      | webpack-dev-server         | Vite 8.4.5, Rsbuild 2.3.10, Parcel 2.16.4, Bun                     |
| `lint`     | ESLint + typescript-eslint | syntax: all five listed today; typed: oxlint + tsgolint, tsrs-lint |
| `coverage` | Jest (Istanbul)            | Vitest (v8), Vitest (Istanbul), bun test, node:test, c8 12.0.0     |
| `browser`  | Cypress 16.6.0             | Playwright 1.66.1, WebdriverIO 10.2.0, Vitest browser mode 5.1.2   |

Biome's type rules use its own inference, so it is ranked in the syntax table only, with a footnote.

## Measures

- **dev:** command start to first rendered page, cold and warm; then file save to the changed text
  showing in the browser, median of 20 edits.
- **lint:** cold and warm per table, with the rule count beside the time.
- **coverage:** wall time with coverage on, and the ratio to the same runner with it off.
- **browser:** cold start to first test finished, and whole-suite time, headless Chromium, one worker.

Peak memory for all. Five rounds, median, on the CI runner, as today.

## Corpus

- **dev:** `app-vite-react`, the only front-end app we have.
- **lint:** all four measured today.
- **coverage:** burgee, the only corpus where Vitest passes its test parity record today.
- **browser:** ten fixture specs against a built `app-vite-react`, written once per tool's API. The page
  says these are ours, not a real project's suite.

## Parity

- **dev:** the page shows the same text before the edit and the same new text after it.
- **lint, syntax:** each tool reports `debugger`, the unused variable and `==` in `planted-lint.ts`.
- **lint, typed:** each tool reports the floating promise, which needs type information.
- **coverage:** the same tests pass, more than zero ran, and line coverage is within 2 points of the
  incumbent's. A wider gap is published as a footnote, not ranked.
- **browser:** all ten specs pass, and a planted failing spec fails.

Today's records already have problems that this work meets first:

| Record (2026-12-21) | Problem                                                                         |
| ------------------- | ------------------------------------------------------------------------------- |
| lint, ESLint        | exits 2 on three of four corpora, so there is no incumbent row there            |
| lint, Biome, tsrs   | fail on all four corpora                                                        |
| test, node:test     | its command globs a burgee folder, so elsewhere it matches no tests and exits 0 |
| test, Jest          | fails on burgee, so coverage has no incumbent yet                               |

## Steps

0. Settle those records. Add a tests-ran count to the test parity check. Proof: a test where a runner
   exits 0 with zero tests is marked failed; ESLint has a passing record on at least two corpora.
1. Split lint. Files: `contenders/lint.json`, `run.mjs`, `planted-lint.ts`, the site build. Proof: the
   lint page has two tables, and a tool that misses the floating promise is absent from the typed one.
2. Coverage. Files: `contenders/coverage.json`. Proof: `run.mjs --category coverage --corpus burgee
--parity` writes a record; a test with a 3-point gap is not ranked.
3. Dev server. Files: `contenders/dev.json`, `fixtures/dev-driver.mjs`. Proof: the driver reports a
   save-to-screen time for every tool, and exits non-zero when the edited text never appears.
4. Browser tests. Files: `contenders/browser.json`, `fixtures/browser/`. Proof: ten specs pass per tool,
   and the planted failing spec makes the run exit non-zero.
5. Workflow and site entries. Proof: the site build writes `dev.html`, `coverage.html` and
   `browser.html`, each with a description and a "what makes it unique" line per tool.

Each step is its own PR and ships alone, in this order.

## Checks

- Every proof above that names a failing case is a test, shown red before the code lands.
- `run.mjs --validate` covers the new files in the existing CI job.
- The weekly run gets longer. Step 5 records the added minutes; past 30, `browser` moves to monthly.

## Open decisions (default I'd take)

1. **Dev server incumbent.** Default: webpack-dev-server, matching the bundler page.
2. **Browser specs are our own fixtures.** Default: yes, labelled on the page; no corpus has a suite
   written for all four tools.
3. **Order.** Default: lint, coverage, dev server, browser tests. The first two reuse the harness.
