# Quality doctrine: how we know the code works

Quality here means certainty: how sure we are, without reading the code, that a change works and
keeps working. An agent can write code faster than anyone can review it. A fast check that fails is
what lets us trust that code. The rest of this page is the practices that raise certainty, who they
come from, and what enforces each one in our repos.

The doctrine's words (**Certainty**, **Enforced**, **Advice**, **Gap**, **Hermetic test**, **Flaky test**,
**Mutation score**, **Test double**, **Observable contract**, **Structure change**, **Behaviour change**) are
defined in [GLOSSARY.md](../../GLOSSARY.md#quality). Use them as defined there; a new term goes there first.

The speed half is in [FAST-CI.md](FAST-CI.md). The per-step enforcers and their gaps are in
[ENFORCERS.md](ENFORCERS.md).

## Who we follow

| Source                                            | Where to read it                                                                                                                                                                             |
| :------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anthropic                                         | [Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices), [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |
| Matt Pocock                                       | [mattpocock/skills](https://github.com/mattpocock/skills) (`grill-with-docs`, `grilling`, `domain-modeling`)                                                                                 |
| Google (Titus Winters, Hyrum Wright, Adam Bender) | [Software Engineering at Google](https://abseil.io/resources/swe-book): ch. 9 code review, 11–13 testing, 23 CI                                                                              |
| Kent Beck                                         | _Test-Driven Development: By Example_, [Test Desiderata](https://testdesiderata.com), _Tidy First?_                                                                                          |
| Martin Fowler                                     | [Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html), [Eradicating Non-Determinism in Tests](https://martinfowler.com/articles/nonDeterminism.html)        |

Winters defines software engineering as programming integrated over time. Every practice below makes
a change safe for the next person to touch, and that next person is usually an agent.

## The practices

Status: **enforced** means a hook or check fails without it. **Advice** means a skill or doc asks for
it and nothing fails. **Gap** means neither exists yet.

### 1. Feedback first

| Practice                                                                       | Source                      | Status in Interlace                                                |
| :----------------------------------------------------------------------------- | :-------------------------- | :----------------------------------------------------------------- |
| Give the agent a way to check its own work before it starts                    | Anthropic                   | Advice: rule 2, the `verify` skill, a Stop-hook nudge              |
| Raise certainty in the code (types, tests, lint) rather than writing more spec | Matt Pocock                 | Enforced: strict TypeScript, oxlint then ESLint, tests at pre-push |
| Every push builds and tests itself                                             | Fowler                      | Enforced: lefthook pre-push and CI on every PR                     |
| Keep the build fast: Beck's ten-minute build, our 5 minutes                    | Beck, Fowler, Google ch. 23 | Budget set in [FAST-CI.md](FAST-CI.md); not measured yet (gap)     |
| Slow checks run post-submit and report, not block                              | Google ch. 23               | Model in eslint `integration-health.yml`; elsewhere a gap          |
| A broken main is fixed before anything else lands                              | Fowler                      | Gap: no check stops merges while `main` is red                     |

### 2. Tests that can fail

| Practice                                                                                 | Source                                                                                   | Status in Interlace                                                      |
| :--------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| Test first: see it fail, make it pass, then refactor                                     | Beck; Anthropic (for agents: commit the failing test, then implement without editing it) | Advice (`superpowers:test-driven-development`)                           |
| Never weaken a test to make it pass                                                      | Anthropic                                                                                | Enforced: `truepass diff` at pre-push in all 8 repos                     |
| If you want it to keep working, test it (the Beyoncé Rule)                               | Google ch. 11                                                                            | Enforced as rule 4: a fix lands with the check that would have caught it |
| Coverage is a signal, not a goal. Mutation testing shows whether a test can fail         | Google ("Code Coverage at Google", "State of Mutation Testing at Google")                | Coverage ratchet on changed lines; mutation score post-submit            |
| Test behaviour through the public API, so a refactor needs no test change                | Google ch. 12; Beck (structure-insensitive)                                              | Advice: review                                                           |
| Tests are deterministic and hermetic. A flaky test is quarantined and fixed, not retried | Google ch. 11, 23; Fowler                                                                | Gap: no flake detector                                                   |
| Prefer real implementations, then fakes, and mocks last                                  | Google ch. 13                                                                            | Advice: review                                                           |
| Tests are fast, isolated, readable and specific about what broke                         | Beck (Test Desiderata)                                                                   | Advice: review                                                           |

### 3. Small, separable changes

| Practice                                          | Source                                       | Status in Interlace                                                  |
| :------------------------------------------------ | :------------------------------------------- | :------------------------------------------------------------------- |
| Small changes, reviewed within a day              | Google ch. 9; Beck; Fowler (integrate daily) | Advice: PR template; no size check (gap)                             |
| Separate structure changes from behaviour changes | Beck (_Tidy First?_)                         | Advice                                                               |
| Make the change easy, then make the easy change   | Beck                                         | Advice                                                               |
| A PR states how it was checked                    | Anthropic; Google ch. 9                      | Template `hookset:pr-checklist`; no check fails an empty table (gap) |

### 4. Contracts others depend on

| Practice                                                                | Source                           | Status in Interlace                                                                         |
| :---------------------------------------------------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------ |
| Every observable behaviour will be depended on by someone (Hyrum's Law) | Google (Hyrum Wright)            | Enforced: `scripts/package-contract.mjs` (publint, attw, tarball import) at pre-push and CI |
| A drop-in is graded by the incumbent's own tests                        | Interlace principle; Hyrum's Law | Enforced in burgee Compatibility                                                            |

### 5. Shared words and simple systems

| Practice                                                                                     | Source                          | Status in Interlace                                             |
| :------------------------------------------------------------------------------------------- | :------------------------------ | :-------------------------------------------------------------- |
| Settle the plan and its words before writing code; update the glossary as each term resolves | Matt Pocock (`grill-with-docs`) | Advice; audit check `glossary` (1 of 8 repos has `GLOSSARY.md`) |
| Start simple; add complexity only when a measurement asks for it                             | Anthropic                       | Advice                                                          |
| Measure the agent setup itself with evals                                                    | Anthropic                       | Gap: no floor-prompt eval ([ENFORCERS.md](ENFORCERS.md))        |

## How this page changes

A practice moves from advice to enforced only when its check exists and is shown failing on the
unfixed state (rule 4). Update the status column in the same PR that adds the check.
