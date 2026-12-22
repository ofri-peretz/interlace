# Intent: whole CI pipelines on typescript.benchmarks.ofriperetz.dev

## Problem

Every category on the site times one tool. A team picks a stack, and its bill is the whole pipeline:
install, type check, lint, format, test, build. Adding up single-tool rows doesn't give that number,
because the tools of one stack share an install and a runtime, and because the slowest step can hide
a 20× win elsewhere. No page of ours answers "what would CI cost if we switched?", and a vendor's
answer covers only its own stack.

Evidence: `ls benchmarks/typescript/contenders` lists one file per tool category and none that runs
two steps together.

## Outcome

One more page, **Pipelines**: a row per stack on the same repo and commit, with the wall time of each
step, the total, and the total again when nothing changed. Steps a stack can't do are marked `*` and
filled by a named tool, never left out of the total. Checked by:
`node benchmarks/typescript/run.mjs --category pipeline --validate` exits 0, and the built
`pipeline.html` has a row for every stack with a passing parity record.

## Out of scope

- Dollar cost, queue time, and remote caches.
- Steps running in parallel across jobs. Each stack runs its steps in order on one runner.
- Tuning a stack for the corpus: each uses its documented defaults plus what parity needs.

## Domain terms

Uses **Incumbent**, **Contender**, **Corpus**, **Cold run**, **Warm run**, **Parity record** (in
`GLOSSARY.md`). Adds **Stack**: a named set of tools that together do every pipeline step.
