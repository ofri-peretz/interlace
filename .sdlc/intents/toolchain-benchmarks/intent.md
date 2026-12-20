# Intent: the rest of the JS/TS toolchain on typescript.benchmarks.ofriperetz.dev

## Problem

`typescript-benchmarks` ships type checking, then formatting and linting. A team choosing its
toolchain still has to pick a transpiler, a test runner, a way to run TS, a package manager, a task
runner, a bundler and an editor server, and every public number for those comes from one vendor's
own benchmark (pnpm.io/benchmarks, Rolldown's and Rspack's blogs) on a corpus that vendor picked.
None of them says which features a contender skipped to get its number.

Evidence: the two corpora we already use show what is at stake. eslint has 1,721 test files and
burgee 419, both Vitest, npm workspaces and turbo (`git ls-files | grep -cE '\.(test|spec)\.'`).
Research on 2026-12-20 found no public harness for editor time-to-first-diagnostic, and several
contenders ship with gaps a speed number hides: Node type stripping can't run enums or parameter
properties, vlt re-resolves instead of reading `package-lock.json`, tsrs has no language server.

## Outcome

Seven more categories on the site, each with the same columns as type checking (corpus size and
shape, cold, warm, warm after one edit, CI and local, peak memory), a card per contender saying
what it is and what makes it different, and a `*` footnote wherever a contender skipped work or
needed the corpus changed. A number is only published for a run that passes the category's parity
check. Checked by: `node benchmarks/typescript/run.mjs --category <c> --validate` exits 0 for every
category, and each category's page lists a parity record per contender.

## Out of scope

- Runtime and server throughput (HTTP, JSON, startup of a deployed app).
- CSS tooling (Lightning CSS, PostCSS), Markdown and image pipelines.
- Remote caches (Nx Cloud, Vercel remote cache): local caches only.
- Paid runners and any contender that needs an account to run.

## Domain terms

Uses **Incumbent**, **Contender**, **Corpus**, **Cold run**, **Warm run**, **Parity record** (all in
`GLOSSARY.md`). Adds none.
