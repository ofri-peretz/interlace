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
The **Gates** that run on a PR before it merges. Budget: 3 minutes per app or package, 5 at most
(docs/ai-sdlc/FAST-CI.md). Google's term; Humble and Farley call it the commit stage.
_Avoid_: PR checks (when you mean the budgeted set), commit stage, fast CI

**Post-submit**:
A check too slow for **Presubmit** that runs on a schedule after merge. A failure opens a GitHub issue,
and a **Scout** fixes it with a PR. Google's term.
_Avoid_: CQ, continuous quality, nightly (when you mean the concept rather than the cadence)

**Scout**:
The agent that picks up open **Post-submit** issues and opens a PR to fix each one.
_Avoid_: Bot, fixer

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

### Claims and products

**Claim**:
A number or statement in prose that names the file and command that reproduce it.
_Avoid_: Stat, fact, evidence claim

**Incumbent**:
The tool a package replaces (commander, chalk, eslint-plugin-import), graded by its own tests.
_Avoid_: Competitor, original, community plugin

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
