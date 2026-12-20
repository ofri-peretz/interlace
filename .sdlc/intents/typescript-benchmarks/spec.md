# Spec: typescript.benchmarks.ofriperetz.dev

## Design

One harness script and one static page, in interlace:

- `benchmarks/typescript/` contains `tools.json` (each tool: id, category, version, commands for cold,
  warm and one-file runs, `incremental: yes|no`, description, what makes it different, source URL,
  known gaps), `corpora.json` (repo, pinned SHA, shape, setup command) and `run.mjs`. The script times
  each tool with hyperfine, records peak RSS, writes the parity record and writes
  `results/<env>/<date>.json`.
- `apps/typescript-benchmarks/` is a static page that reads only the committed results JSON. Nothing
  is fetched at runtime (static projection).
- CI runs `.github/workflows/typescript-benchmarks.yml` (on demand and weekly, on `ubuntu-24.04`,
  pinned runner image), uploads results and opens a PR with the new JSON. A human merge publishes it.

Rejected: scraping vendor-published numbers. They are what this site exists to replace.

## Contenders (versions pinned in `tools.json`, refreshed by the weekly run)

| Category | Incumbent | Contenders | Excluded, with reason shown on the page |
|---|---|---|---|
| Type check | `typescript` 7.1.2 (`tsc`) | `@typescript/native-preview` (tsgo nightly), `tsrs` 7.1.0, `tsc-rs`, `bun check`, `deno check` | stc and ezno: unmaintained or not a full checker |
| Format | Prettier 3 | Biome, oxfmt, dprint, `bun fmt`, `deno fmt` | none |
| Lint | ESLint 10 + typescript-eslint | oxlint (plus type-aware via tsgolint), Biome lint, `deno lint`, `tsrs-lint` | none |

Apples to apples:
- Type check: check only. Where a corpus uses project references, every tool that has to write
  declarations writes them to a temp outDir. A tool that skips emit gets `*`.
- Format: `--check` over the same file list. Output parity is the share of files byte-identical to
  Prettier's.
- Lint: time the rules every tool implements (the shared subset is listed per corpus), plus each tool
  on its own recommended set. The two are separate tables, never mixed.

## Corpora

| Id | Shape | Source | Why |
|---|---|---|---|
| burgee | monorepo, packages checked one at a time | ofri-peretz/burgee @ SHA | small, about 380 files |
| interlace-eslint | monorepo with project references (`-b`) | ofri-peretz/eslint @ SHA | medium, 36 projects |
| polyrepo-set | 5 independent repos, one per job | pinned OSS repos | polyrepo cost, each paying startup |
| xl-single | one large project | pinned large OSS TS repo | scale ceiling |

Each row shows LOC (non-blank, non-comment TS/JS lines from `git ls-files`, counted by `run.mjs`, no
new dependency) and the file count.

## Steps

1. Add `tools.json` and `corpora.json` with descriptions and the type-check tools only. Proof:
   `node benchmarks/typescript/run.mjs --validate` exits 0. Before this step the file doesn't exist.
2. Parity gate: run each type checker on each corpus, then again with `fixtures/planted-errors.ts`
   copied into one package of each corpus (so it's checked under that corpus's own tsconfig, as in
   `evidence-2026-12-20.md`), and compare normalized diagnostics with tsc's. Proof: `run.mjs --parity` writes `parity/*.json`, and a test that
   feeds it a tool missing one planted error exits non-zero.
3. Timing: cold (`--prepare` wipes caches), warm with no change, warm after one edited file, plus peak
   RSS. Proof: `run.mjs --env local` writes a results file that matches the JSON schema
   (`results.schema.json`, validated in the test).
4. CI workflow on `ubuntu-24.04` that opens a results PR. Proof: a `workflow_dispatch` run is green and
   its PR contains `results/ci/*.json`.
5. Static page: tables per category and corpus, cold, warm and one-file columns, CI headline with local
   beside it, `*` footnotes, tool cards. Proof: the page builds, and a test fails when a published
   cell has no parity record or a `*` has no footnote.
6. **Release (v1, type check only).** `typescript.benchmarks.ofriperetz.dev` points at the app,
   after Ofri's Deploy gate. Proof: `curl -sI https://typescript.benchmarks.ofriperetz.dev` returns 200.
   Formatters and linters ship as updates to the live site, not as a precondition for it.
7. Add formatters, then linters (steps 1–5 again per category). Proof: same commands with
   `--category format|lint`, and the live page shows the new tables.

## Later categories (planned in `../toolchain-benchmarks/`; same corpora, parity gate and columns)

In order of how much they share with v1:

1. Transpile and declaration emit: tsc emit, `isolatedDeclarations` via oxc-transform, swc, esbuild,
   Babel. Parity = byte-identical `.d.ts`, or a footnote.
2. Running TS directly: `node --experimental-strip-types`, tsx, bun, deno. Startup time on a CLI.
3. Test runners: Vitest, Jest, `bun test`, `node:test`. Parity = same pass and fail counts.
4. Package managers: npm, pnpm, yarn, `bun install`. Cold, warm-cache and lockfile-only installs.
5. Bundlers and minifiers: Vite (Rolldown), esbuild, Rspack, Bun build; terser, oxc-minify, swc.
   Parity = the bundle runs its smoke test, and size is reported beside time.
6. Monorepo task runners: turbo, nx. Cold and cache-hit.
7. Editor latency (tsserver, tsgo LSP, tsrs LSP): time to first diagnostic after an edit.

## Checks

- `run.mjs --verify` (from the Outcome) runs in CI on every PR that touches `benchmarks/typescript` or
  the app. It is proven red by deleting one parity record.
- A planted-error fixture test proves the parity gate catches a checker that misses an error.

## Open decisions (default in brackets)

1. XL corpus [microsoft/vscode at a pinned tag, the largest widely-known TS codebase].
2. Polyrepo set [5 mid-size OSS TS repos chosen for spread: library, CLI, React app, Node service,
   types-heavy].
3. Headline runner [GitHub-hosted `ubuntu-24.04`, 4 vCPU. A larger runner costs money and is Ofri's call].
4. Local results published [yes, labelled machine and load, never as the headline].
5. Results cadence [weekly plus on-demand. A new tool release only updates the page after a human
   merges the PR].
6. Domain and DNS [Ofri: subdomain creation and publishing under his name are one-door].
