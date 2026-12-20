# Spec: the rest of the JS/TS toolchain

Builds on `../typescript-benchmarks/spec.md`: same runner (`benchmarks/typescript/run.mjs`), same
corpora, same timing columns, same rule that a number without a passing parity record is not
published. Each category below is one `--category` value, one `contenders/<c>.json`, one page
section, and ships as an update to the live site.

## Design

- One runner, one JSON file per category listing contenders, the exact command per corpus, the
  parity check, and footnotes. Adding a contender is a data change, not code.
- Versions are pinned from `npm view <pkg> version` (or the release page for binaries) when the
  file is written, and the page shows them. Research on 2026-12-20 left several versions
  unverified; nothing publishes from a version it didn't install.
- Each contender card: what it is, what it's written in, what makes it different, and what it
  doesn't do. One or two sentences each, sourced from the project's own docs.
- Rejected: one harness per category. Seven harnesses drift seven ways; the timing and CI code is
  the same for all of them.

## Categories, in build order (ordered by how much each reuses)

Each row: incumbent first, then contenders. "Parity" is what has to match the incumbent before a
number is shown.

### 1. Transpile and declaration emit (`emit`)

- **Contenders:** tsc 7.1 (incumbent), tsrs, oxc-transform (`isolatedDeclarations`), swc, esbuild,
  Babel 8.
- **Measures:** JS emit and `.d.ts` emit as separate columns. esbuild and Babel have no `.d.ts`
  column ("not offered").
- **Parity:** the corpus's own test suite passes on each contender's JS output, and its `.d.ts`
  files match tsc's after normalizing whitespace and import order.
- **Known footnotes:** oxc and swc need `isolatedDeclarations`; the footnote names how many files
  of the corpus had to be annotated. Const enums and decorator metadata where unsupported.

### 2. Test runners (`test`)

- **Contenders:** Vitest (incumbent here; both corpora use it), Jest 30, `bun test`, `node:test`.
- **Measures:** full run, re-run of the tests related to one changed file, and watch-mode latency
  from save to result.
- **Parity:** same pass/fail count per test file as Vitest.
- **Known footnotes:** how many test files ran unchanged. Jest needs a TS transform (named in the
  footnote); `node:test` needs a `vi` → `node:test` port, so it runs on a stated subset only.

### 3. Running TS directly (`run`)

- **Contenders:** Node type stripping (incumbent: no install), tsx, Bun, Deno.
- **Measures:** startup to exit of a hello-world `.ts`, and of each corpus's own CLI entry with
  `--help`. Compile cache on and off as separate columns where a tool has one.
- **Parity:** same stdout and exit code.
- **Known footnotes:** Node can't run enums, parameter properties or namespaces with runtime code;
  the footnote lists which corpus files it couldn't load.

### 4. Package managers (`install`)

- **Contenders:** npm (incumbent), pnpm, Yarn 4, `bun install`, aube, vlt.
- **Measures:** install with a cold cache, a warm cache, and with `node_modules` already present,
  each from the committed lockfile.
- **Parity:** the installed tree has the same name@version set as npm's (`npm ls --all --json`,
  normalized), and the corpus's typecheck still passes.
- **Known footnotes:** whether it read `package-lock.json` as is or converted or re-resolved it
  (vlt re-resolves). Yarn PnP is off; `nodeLinker: node-modules` is named in the footnote.

### 5. Monorepo task runners (`tasks`)

- **Contenders:** turbo (incumbent; both corpora use it), Nx, moon, Lage.
- **Measures:** `typecheck` + `build` across all packages with no cache, then fully cached, then
  after one edited package.
- **Parity:** same set of tasks run on the edited-package case, and the same build outputs (hash).
- **Known footnotes:** config each tool needed (lines added), local cache only.

### 6. Editor latency (`lsp`)

- **Contenders:** TS 7.1's language server (incumbent), tsgo `--lsp`, tsrs (no LSP today: listed
  as "not offered" until it ships one), Biome LSP, oxc language server for lint diagnostics.
- **Measures:** time from opening a file in a cold server to first diagnostics, and from one edit
  to updated diagnostics, on a fixed list of files per corpus. Small stdio JSON-RPC client in the
  runner; no editor involved.
- **Parity:** the diagnostics published match the type-check parity record for that file.
- **Known footnotes:** lint servers and type servers are in separate tables, since they don't
  answer the same question.

### 7. Bundlers and minifiers (`bundle`)

- **Contenders:** Vite 8 (Rolldown; incumbent), Rolldown alone, esbuild, Rspack 2, Bun build,
  Parcel. Minifiers: terser (incumbent), esbuild, swc, oxc-minify.
- **Corpus:** eslint and burgee are libraries with no app to bundle, so this category adds an
  app corpus (open decision below).
- **Measures:** production build cold and cached, dev-server start and HMR latency for Vite-shaped
  tools, output size raw and gzip.
- **Parity:** the built app passes the same smoke test (loads, renders, no console errors).
  Minifiers: the minified bundle still passes it, and size is reported beside time.
- **Known footnotes:** tools that skipped source maps or type checks get a `*`.

## Steps

Every step lands as its own PR. Steps 2–8 each end in a page update.

1. Per-category contender files and schema: `benchmarks/typescript/contenders/{emit,test,run,install,tasks,lsp,bundle}.json`.
   Proof: `node benchmarks/typescript/run.mjs --category emit --validate` exits 0, and exits non-zero
   when a contender has no parity command. Before this step `--category emit` is rejected.
2. `emit`: commands, parity (corpus tests on emitted JS, normalized `.d.ts` diff). Proof:
   `run.mjs --category emit --parity` writes `parity/emit/*.json`; a test that drops one `.d.ts`
   file from a contender's output makes it exit non-zero.
3. `test`: same, parity on per-file pass/fail counts. Proof: `run.mjs --category test --parity`
   exits non-zero when fed a result missing one failing test.
4. `run`: proof as above on stdout and exit-code mismatch.
5. `install`: proof as above on a tree with one version changed. Runs in CI only (a local cold-cache
   install wipes caches other sessions use).
6. `tasks`: proof as above on a task set missing one package.
7. `lsp`: the JSON-RPC client. Proof: `run.mjs --category lsp --parity` against the incumbent
   prints first-diagnostic latency for every listed file, and exits non-zero when a server never
   publishes diagnostics within 30 s.
8. `bundle`: after the app corpus is chosen. Proof: smoke test fails on a bundle with one module
   removed.

## Checks

- `run.mjs --validate` in CI for every category file (schema, a parity command per contender,
  a source link per card).
- Each step's parity test is written first and shown to fail on a deliberately broken result
  before the category is wired in.
- The weekly CI benchmark job from the type-check spec runs every category that has a passing
  parity record; a category whose parity fails keeps its last published numbers and shows the date.

## Open decisions (default I'd take)

1. **Build order.** Default: the order above. Bundlers last because they need a new corpus.
2. **App corpus for bundling.** Default: one public, permissively licensed Vite React app
   pinned to a commit, plus esbuild's three.js ×10 synthetic, which most vendor numbers already use.
3. **`node:test` on Vitest suites.** Default: run it on the subset that ports mechanically and
   say so, rather than hand-port 2,000 test files.
4. **One combined "toolchain" page or a page per category.** Default: a page per category, with the
   type-check page as the landing page.
