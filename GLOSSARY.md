# Interlace ecosystem

The words every Interlace repo shares: eslint, burgee, serverless, blog, subagent-gateway, workshops, agents
and this one. A repo's own `GLOSSARY.md` links here and defines only its local terms; where it uses a shared
word, it means what this file says. The `domain-modeling` skill keeps both in step with the code.

## Language

### Working the AI-SDLC

**Stage**:
One of the six steps a change moves through (Plan, Design, Build, Test, Deploy, Maintain), each handing off
through a committed file.
_Avoid_: Phase, step, station

**Intent**:
`.sdlc/intents/<slug>/intent.md`: the problem, who it hurts, and the outcome a command can check. The **Plan**
**Stage** writes it.
_Avoid_: Proposal, ticket, plan

**Spec**:
`spec.md` beside the **Intent**: the design, numbered steps each with a proving command, and the checks. A human
accepts it at a **Human gate** before any build.
_Avoid_: Design doc, plan, model (for a formal model, say **Model**)

**Human gate**:
One of the two points where a person, not the agent that did the work, accepts it: Design→Build (the
`spec-accepted` label) and Deploy.
_Avoid_: Approval, sign-off, gate (alone)

**Two-door decision**:
A choice that is cheap to reverse, so the agent makes it and logs it. A one-door decision goes to Ofri.
_Avoid_: Minor decision, judgment call

**Decision record**:
A committed file that states one decision, its reason and the alternative rejected (an ADR).
_Avoid_: Note, log entry

### Checks

**Gate**:
A pass/fail check that blocks a commit, push or merge: a **Lock test**, a lint run, a CI job.
_Avoid_: Detection gate (say **Precondition**), lock (for the check in general)

**Lock test**:
A test that fails when a repo invariant breaks, named `*-lock.test.*`. One kind of **Gate**.
_Avoid_: Lock (alone), guard test

**Presubmit**:
The **Gates** that run on a PR before it merges. Budget: 5 minutes per app or package, 10 at most
(docs/ai-sdlc/FAST-CI.md). Google's term; Humble and Farley call it the commit stage.
_Avoid_: PR checks (when you mean the budgeted set), commit stage, fast CI

**Post-submit**:
A check too slow for **Presubmit** that runs on a schedule after merge. A failure opens a GitHub issue,
and a **Scout** fixes it with a PR. Google's term.
_Avoid_: CQ, continuous quality, nightly (when you mean the concept rather than the cadence)

**Scout**:
The agent that picks up open **Post-submit** issues and opens a PR to fix each one.
_Avoid_: Bot, fixer

**Watch**:
A scheduled task that reads one outside source (a top-six source in `RESOURCES.md`) and files an issue
for each change worth taking. A **Scout** then turns the issue into a PR.
_Avoid_: Scout (for the part that reads the source), crawler

**Sync PR**:
A PR the skills repository opens in another repo to bring its skills, hookset version and shared CI checks
up to the current release. It never edits that repo's own `CLAUDE.md` or the skills it wrote.
_Avoid_: Rollout, bump PR

**Skill eval**:
A fixed set of prompts run against a skill: trigger cases (should it load?) and task cases (deterministic
checks on the transcript). Its pass rate is a **Ratchet**, so a change to the skill may not lower it.
_Avoid_: Benchmark (when you mean pass/fail cases), vibe check

**Cycle**:
A fixed 30-day window counted from 2026-12-14. Each segment's target for a cycle is twice what it
merged in the cycle before; `pace.mjs` prints the target and whether merges to date keep pace.
_Avoid_: Sprint, month (cycles do not follow the calendar)

**Ready queue**:
The intents whose spec carries `spec-accepted` and that no PR builds yet: work an agent can start
without a human. `pace.mjs` counts it.
_Avoid_: Backlog (that includes unaccepted intents)

**Model eval**:
A replay of closed intents against a model, scored by how many of each spec's own checks pass. It
decides whether a new model replaces the one set in `.sdlc/model.json`.
_Avoid_: Benchmark (when you mean our own intents), vibe check

**Station**:
A point in the workflow where **Hooks** run: pre-commit, commit-msg, pre-push, a Claude Code event, CI.
hookset ships a **Preset** per station.
_Avoid_: Stage, checkpoint

**Hook**:
A script bound to a **Station**: a git hook (lefthook) or a Claude Code hook. Say which.
_Avoid_: Hook for an article or chapter opener (say **Opener**); hook for a framework lifecycle handler (say
**Lifecycle handler**)

**Control band**:
A measured rate with a tolerance, in `.sdlc/bands/*.json`. A breach writes a new **Intent**.
_Avoid_: Threshold, sigma band

**Ratchet**:
A stored best value that a check may only move one way: a count that may only shrink, a score that may only rise.
_Avoid_: Baseline (when it can move both ways), cliff

**Floor**:
A numbered set of minimum requirements a kind of thing must meet, always named by its kind: the component floor
(R1–R26), the CLI floor.
_Avoid_: Bar, minimum, floor (unqualified)

**Verify**:
Build the change and run it as its user would, then read back what it reports. The `verify` skill does it.
_Avoid_: Verify for a test suite (say the command) or a staleness check (say **Staleness check**)

### Quality

**Certainty**:
How sure we are, without reading the code, that a change works and keeps working. What the quality doctrine
(docs/ai-sdlc/QUALITY.md) raises, through types, tests, lint and **Gates** rather than longer **Specs**.
_Avoid_: Quality (alone), confidence score, CQ

**Enforced**:
A practice a **Gate** fails without. One of three statuses in QUALITY.md, with **Advice** and **Gap**.
_Avoid_: Required (for something only a doc asks for)

**Advice**:
A practice a skill or doc asks for, where nothing fails if it is skipped.
_Avoid_: Policy, rule (both imply a **Gate**)

**Gap**:
A practice with neither a **Gate** nor **Advice** yet. Listed in QUALITY.md or ENFORCERS.md until a check closes
it, shown failing on the unfixed state first.
_Avoid_: Debt, TODO

**Hermetic test**:
A test whose result depends only on the code under test: no network, clock, shared state or test order. Google
ch. 11.
_Avoid_: Isolated test (Beck uses it for order-independence only), unit test (that names the scope)

**Flaky test**:
A test that passes and fails on the same code. It is quarantined and fixed, never retried until green (Fowler).
_Avoid_: Intermittent, unstable, load flake (when the cause is not yet known)

**Mutation score**:
The share of deliberate code changes (mutants) that make at least one test fail. Shows whether tests can fail;
line coverage shows only that code ran. Runs **Post-submit**.
_Avoid_: Test strength, coverage (they measure different things)

**Test double**:
A stand-in for a real dependency in a test. Prefer the real thing, then a fake, and a stub or mock last (Google
ch. 13).
_Avoid_: Mock (for every kind of double)

**Observable contract**:
Everything a caller can see a package do: exports, types, output, errors, timing. By Hyrum's Law every part of it
has a dependent, so each change to it is checked, not only the documented API.
_Avoid_: Public API (narrower), interface

**Structure change**:
A change that alters how code is arranged but not what it does. It lands apart from a **Behaviour change** (Beck,
_Tidy First?_).
_Avoid_: Refactor (when it also changes behaviour), cleanup

**Behaviour change**:
A change that alters what the code does, and so needs a test that fails without it.
_Avoid_: Feature (for a fix), refactor

### Claims and products

**Claim**:
A number or statement in prose that names the file and command that reproduce it.
_Avoid_: Stat, fact, evidence claim

**Incumbent**:
The tool a package replaces (commander, chalk, eslint-plugin-import), graded by its own tests.
_Avoid_: Competitor, original, community plugin

**Contender**:
A tool timed against an **Incumbent** on the benchmark site (tsrs, Biome, oxlint).
_Avoid_: Competitor, alternative

**Corpus**:
A codebase pinned to a commit that every **Contender** runs on, labelled with its shape and lines of code.
_Avoid_: Fixture repo, sample, test project

**Cold run**:
A timed run with no cache, build info or output from an earlier run on disk.
_Avoid_: Clean build, fresh run

**Warm run**:
A timed rerun with the previous run's cache in place, with no change or one edited file.
_Avoid_: Incremental build (say which: no change or one file)

**Parity record**:
The stored comparison of a **Contender**'s diagnostics or output with the **Incumbent**'s on one **Corpus**,
required before its time is published.
_Avoid_: Compat check, conformance

**Stack**:
A named set of tools that together do every step of a CI pipeline, timed as one **Contender**.
_Avoid_: Toolchain (that is the whole field), preset, bundle

**Drop-in**:
A package that replaces its **Incumbent** with no code change.
_Avoid_: Compatible, alternative

**Lint rule**:
One check in an ESLint plugin, with its CWE and fix.
_Avoid_: Rule (alone: say **Lint rule**, **Floor** item or **Checklist item**)

**Checklist item**:
One box in the shared PR checklist or `.sdlc/checklist.yaml`, ticked or struck with a reason.
_Avoid_: Rule, requirement

**Preset**:
A named bundle a package exports for consumers to switch on: an ESLint config, a hookset **Station** preset.
_Avoid_: Profile, pack

**Plugin**:
Always name the host: ESLint plugin, Serverless plugin, Claude Code plugin. Inside a burgee package, the
object that extends it is an **Extension**.
_Avoid_: Plugin (unqualified)

**Subagent**:
A Claude Code agent another session starts for one task. subagent-gateway calls its own **Workers**.
_Avoid_: Agent (alone), helper

**Session**:
One Claude Code conversation.
_Avoid_: Session for a live workshop (say **Room**)

## Interlace design system

Terms local to this repo: a shadcn registry of React components on Base UI and Tailwind CSS v4, copied into
the consumer's tree.

**Registry**:
The shadcn-format catalogue at ds.interlace.tools that serves each **Primitive** and **Block** as
`/r/<name>.json`, plus an `llms.txt` agent index.
_Avoid_: Package, library, bundle

**Consumer**:
A project that installs source from the **Registry** and owns the copied file.
_Avoid_: User, adopter, downstream

**Primitive**:
A single component in `packages/ui/src/primitives` that declares a **Minimum viewport** and a **Server boundary**.
_Avoid_: Atom, base component, widget

**Block**:
A composition of **Primitives** in `packages/ui/src/blocks` that solves one page-level job.
_Avoid_: Section, template, module

**Install prompt**:
The PWA offer to add the site to the home screen (`InstallPrompt`, `useInstallPrompt`). It is not a copyable
install command: that is the `install-hero` block.
_Avoid_: Install command, install snippet

**Template**:
A whole page in `packages/ui/src/templates` composed of **Blocks** and patterns, served as `registry:block`.
_Avoid_: Layout, page kit, starter

**Compound component**:
A **Primitive** exposed as a parent with named parts (`ClaimCard.Claim`) so a **Consumer** arranges them
without a `className`.
_Avoid_: Slot component, composite

**Minimum viewport**:
The smallest width a **Primitive** declares it works at, held by `primitives-min-viewport-lock.test.tsx`.
_Avoid_: Breakpoint floor, min width

**Server boundary**:
Whether a **Primitive** runs as a server component or needs browser state.
_Avoid_: Client flag, RSC mode

**Token layer**:
One of four cascade layers (brand, semantics, structure, page) that theme the system by CSS variables.
_Avoid_: Theme, skin

**Philosophy**:
A `*_PHILOSOPHY.md` charter in `docs/philosophies/`, the source of truth for one area.
_Avoid_: Guideline, style guide
