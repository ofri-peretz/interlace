# Intent: dev server, type-aware lint, coverage and browser tests on typescript.benchmarks.ofriperetz.dev

## Problem

The site times batch commands. Four costs teams pay daily are missing or hidden:

- **Dev server:** no category measures startup or hot reload.
- **Lint:** one table mixes syntax-only and type-aware runs. `deno lint` has no type-aware rules and
  `oxlint --type-aware` builds a type program, yet both sit in one ranking.
- **Coverage:** every test row runs with coverage off, while many CI pipelines run with it on.
- **Browser tests:** no category starts a browser.

Evidence: `ls benchmarks/typescript/contenders` has no dev-server, coverage or browser file, and
`contenders/lint.json` has one command set per tool.

## Outcome

Three new pages (**Dev server**, **Coverage**, **Browser tests**), and a **Lint** page with two tables,
syntax-only and type-aware. Checked by: `node benchmarks/typescript/run.mjs --category <id> --validate`
exits 0 for `dev`, `coverage`, `browser` and `lint`, and each built page has at least two ranked tools
on at least one corpus.

## Out of scope

- Framework dev servers (Next.js, Nuxt, Astro): they time the framework, not the tool.
- Cloud browser grids, sharding and visual comparison.
- Unused-code finders, CSS tools and git hook runners.
- Whole pipelines: `docs/pipeline-benchmarks-intent` covers those.

## Domain terms

Uses **Incumbent**, **Contender**, **Corpus**, **Cold run**, **Warm run**, **Parity record** (in
`GLOSSARY.md`). Adds none.
