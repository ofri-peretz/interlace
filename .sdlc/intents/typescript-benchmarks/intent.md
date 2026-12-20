# Intent: typescript.benchmarks.ofriperetz.dev

## Problem

Teams choosing a JS/TS toolchain in 2026 have to compare vendor-published numbers. Each vendor measures
on its own corpus, machine and flags, and none of them reports what its tool does not support. Examples:

- `bun check -b` writes no declaration files, but `tsc -b` and `tsrs -b` must. On interlace/eslint
  (36 projects, 833 files) the medians were tsc 7.1.2 11.4s, tsrs 7.1.0 5.1s and bun 8.5s. The bun
  number measures less work.
- On burgee (10 packages, checked one at a time) the order flips: bun 1.6s, tsrs 3.4s, tsc 4.2s. Corpus
  shape changes the winner.
- Both runs ran at load average 47–65 on a 14-core laptop that runs endpoint scanning. Local numbers
  alone can't be reproduced.

Evidence: the 2026-12-20 run (commands and results in [evidence-2026-12-20.md](evidence-2026-12-20.md)).

## Outcome

A static site at `typescript.benchmarks.ofriperetz.dev`, built from results JSON that CI writes, where:

1. Every tool in each category is timed on the same corpora with commands that do the same job: type
   checkers, formatters and linters, each against its incumbent (tsc 7.1, Prettier, ESLint).
2. Each corpus row shows its shape (single package, monorepo with project references, polyrepo), its
   lines of code and its file count.
3. Each tool is timed cold, warm with no change, and warm after editing one file. Where a tool has no
   incremental mode the cell reads "no", not a number.
4. CI numbers (clean GitHub Actions runner, pinned spec) are the headline. Local numbers appear beside
   them, labelled with the machine and its load.
5. A tool's time is published only after its output matches the incumbent on that corpus plus a
   planted-error fixture. Any difference, unsupported feature or skipped work (such as no emit) gets a
   `*` footnote under that table.
6. Each tool has a one-paragraph card covering what it is, what makes it different, the version
   measured and a link to its source.

Check: `npm run bench:typescript -- --verify` exits 0 only if every published number has a matching
parity record and every `*` resolves to a footnote.

## Out of scope

- Bundlers, test runners, package managers, transpilers and editor latency: listed under "Later
  categories" in `spec.md`, each a later intent.
- Windows (some contenders, such as tsc-rs, don't ship for it). The page says so.
- Recommending a tool. The page reports and does not rank.

## Domain terms

Uses **Incumbent** and **Claim**. Adds to `GLOSSARY.md`: **Contender**, **Corpus**, **Cold run**,
**Warm run**, **Parity record**.
