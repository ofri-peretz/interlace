# Spec: whole CI pipelines

Builds on `../toolchain-benchmarks/spec.md`: same runner, corpora, pinned versions, CI job and rule
that nothing is published without a passing parity record.

## Design

- `contenders/pipeline.json` lists stacks. Each stack maps the six steps to a contender id that
  already exists in another category file, so commands and versions are never written twice.
- `run.mjs` runs the steps in order, times each one, and sums them. The total is measured time, not a
  sum of the numbers on other pages.
- Rejected: one shell script per stack. The commands would drift from the category pages.

## Stacks

| Stack               | Install      | Type check | Lint      | Format   | Test     | Build     |
| ------------------- | ------------ | ---------- | --------- | -------- | -------- | --------- |
| Classic (incumbent) | npm          | tsc 7.1    | ESLint    | Prettier | Jest     | webpack   |
| VoidZero            | pnpm         | tsgo       | oxlint    | oxfmt    | Vitest   | Vite      |
| Biome               | pnpm         | tsc 7.1    | Biome     | Biome    | Vitest   | Rspack    |
| Bun                 | bun install  | bun check  | `*`       | bun fmt  | bun test | bun build |
| Deno                | deno install | deno check | deno lint | deno fmt | `*`      | `*`       |

`*` steps use the Classic tool, are named in the footnote, and count in the total.

## Corpus

burgee. It is the only corpus where install, tests and package builds all run in the harness today.
Test covers the linegauge package without `check.test.ts`, the scope the test page uses. Build bundles
that package's entry for every stack. The page states both limits.

## Parity

A stack is published only if every step has a passing parity record on burgee in its own category, and
the six steps also exit 0 when run back to back on a clean checkout. The second half catches a tool
that only works on another tool's install.

Four of these tools fail parity on burgee today (results of 2026-12-21), so as things stand only
Classic's and Bun's type check, format and install steps would pass:

| Tool       | Record                          | Effect                    |
| ---------- | ------------------------------- | ------------------------- |
| pnpm       | install exits 1                 | blocks VoidZero and Biome |
| oxlint     | exits 0, lint parity fails      | blocks VoidZero           |
| Biome lint | exits 1                         | blocks Biome              |
| deno check | finds 0 of the 8 planted errors | blocks Deno               |

`deno install` is not in `contenders/install.json` yet, and Jest and webpack have no published burgee
record. Step 0 settles each one: fix our setup if it is at fault, else the step becomes `*`.

## Measures

Per step and total: cold (no caches, no `node_modules`), and warm (same commit, caches kept). Five
rounds, median, CI runner. Peak memory is the highest step's.

## Steps

0. Add `deno install`, and settle the failing tools above. Proof: every step in the stack table has
   a passing burgee record in its category or is marked `*`.
1. `contenders/pipeline.json` and validation that every step names an existing contender. Proof:
   `run.mjs --category pipeline --validate` exits 0; a test with an unknown id makes it exit non-zero.
2. Back-to-back run and parity. Proof: `run.mjs --category pipeline --corpus burgee --parity` writes
   `parity/pipeline/burgee.json`; a test where one step fails marks the stack failed.
3. Per-step timing. Proof: the results file validates, and each total equals the sum of its measured
   steps.
4. Page and workflow entry. Proof: the site builds `pipeline.html`, and a test fails when a `*` step
   has no footnote.

## Checks

- Steps 0–4 each add the test named in their proof, shown red before the code lands.
- The weekly CI job runs `pipeline` last, on burgee only.

## Open decisions (default I'd take)

1. **Which stacks.** Default: the five above.
2. **Missing steps.** Default: fill with the Classic tool and mark it, so every total covers the same
   work.
3. **Corpus.** Default: burgee only; add interlace-eslint once Jest or Bun can run its tests.
