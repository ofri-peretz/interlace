# Component inventory: onboarding

What Interlace has for building a product onboarding flow, and what it is missing.
The flow itself is broken down in [onboarding-breakdown.md](./onboarding-breakdown.md), and a
question-per-screen flow in [postman-onboarding-breakdown.md](./postman-onboarding-breakdown.md);
the composed example is the `Pages/Onboarding` story in `apps/storybook`.

Status: **built** ships in `@interlace/ui` today. **missing** is a known gap, not started.

| Need                                               | Component                        | Import                                            | Status                                     |
| -------------------------------------------------- | -------------------------------- | ------------------------------------------------- | ------------------------------------------ |
| Step progress across the flow                      | `StepNav`                        | `@interlace/ui/patterns/step-nav`                 | built (new)                                |
| Wait for the first event / call                    | `ListenStatus`                   | `@interlace/ui/patterns/listen-status`            | built (new)                                |
| Persistent setup checklist                         | `SetupChecklist`, `SetupTask`    | `@interlace/ui/patterns/setup-checklist`          | built                                      |
| Pick a product or goal                             | `ChoiceCardGroup`, `ChoiceCard`  | `@interlace/ui/choice-card`                       | built                                      |
| Pick an SDK / framework                            | `Tabs`                           | `@interlace/ui/tabs`                              | built                                      |
| Install snippet with copy feedback                 | `CodeBlock` ("Copied" for 1.5s)  | `@interlace/ui/code-block`                        | built                                      |
| Config rows                                        | `Switch`, `Label`                | `@interlace/ui/switch`, `@interlace/ui/label`     | built                                      |
| Step footer buttons, loading state                 | `Button`                         | `@interlace/ui/button`                            | built                                      |
| Success burst / drawn check                        | `Celebrate`, `CelebrateCheck`    | `@interlace/ui/effects/celebrate`                 | built                                      |
| Progress bar                                       | `Progress`                       | `@interlace/ui/progress`                          | built                                      |
| Loading placeholders                               | `Skeleton`, `Spinner`            | `@interlace/ui/skeleton`, `@interlace/ui/spinner` | built                                      |
| Toasts                                             | `Toast`                          | `@interlace/ui/toast`                             | built                                      |
| Empty states                                       | `EmptyState`                     | `@interlace/ui/patterns/empty-state`              | built                                      |
| Keyboard shortcut hints                            | `Kbd`                            | `@interlace/ui/kbd`                               | built                                      |
| Multi-step form with its own stepper               | `MultiStepForm`                  | `@interlace/ui/patterns/multi-step-form`          | built                                      |
| Full-screen particle confetti                      | —                                | —                                                 | missing (Celebrate covers the small burst) |
| Inline copy pill (copy a token or key)             | —                                | —                                                 | missing (CodeBlock covers snippets)        |
| Step footer layout (Back / Skip / Continue)        | —                                | —                                                 | missing (compose with Button)              |
| Checklist skipped / locked task states             | `SetupTask`                      | —                                                 | missing                                    |
| Yes/no or chip answer that advances the flow       | `ToggleGroup` (single)           | `@interlace/ui/toggle`                            | built (compose)                            |
| One question per screen, branching, vertical slide | `QuestionFlow`, `QuestionStep`   | —                                                 | missing                                    |
| Select option with icon + one-line description     | `SelectItem`                     | `@interlace/ui/select`                            | missing (slots)                            |
| Offer card (download the app, read the docs)       | `Card`, `FeaturedIcon`, `Button` | `@interlace/ui/card`                              | built (compose)                            |

## Room for later steps

`StepNav` and `SetupChecklist` take steps as data, so a step such as "connect your agent to the
MCP server" or "add the Claude connector" is one more entry, with a `CodeBlock` to paste and a
`ListenStatus` that waits for the first call. Nothing new is needed until a step wants a state
these do not have.
