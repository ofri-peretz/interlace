# Onboarding flow breakdown

A piece-by-piece teardown of a product-analytics onboarding flow, written to rebuild it in
`@interlace/ui`. The reference was PostHog's in-app onboarding: its frontend is MIT outside
`ee/`, and nothing here comes from `ee/`. Credit is in [`../NOTICE`](../NOTICE) and in the
header of each adapted file. What we take is structure and behaviour. We do not take the logo,
the illustrations, product names, marketing copy or the colour palette. Every colour, radius,
duration and easing below maps to an Interlace token.

Source paths are under `frontend/src/` in `github.com/PostHog/posthog` (read 2026-12-16).

**Status key:** **built** = shipped in this package, **composed** = no new component,
assembled from parts we already had, **missing** = not built (see the reason).

## 1. The flow at a glance

```text
  Pick a goal ──▶ Pick products ──▶ Install ──▶ Verify ──▶ Configure ──▶ Done
   (choice grid)   (choice grid)    (snippet)   (listen)   (switch rows)  (celebrate)
        │                                                                     │
        └──────── StepNav on top, SetupChecklist beside, footer below ────────┘
```

| Phase     | Shows                                 | Moves on when                                 |
| --------- | ------------------------------------- | --------------------------------------------- |
| Goal      | ChoiceCardGroup (single)              | a card is picked + Continue                   |
| Products  | ChoiceCardGroup (multiple)            | at least one picked + Continue                |
| Install   | Tabs of CodeBlock, one per SDK        | Continue, or Skip                             |
| Verify    | ListenStatus `waiting`                | the first event arrives → `received`          |
| Configure | Switch rows                           | Continue, or Skip                             |
| Done      | Celebrate + CelebrateCheck + next CTA | the reader opens the product                  |

Every phase is a data entry (`{ id, title, status }`). Adding a phase is one more entry; nothing
in StepNav or SetupChecklist names a phase. That is the room left for Ringo's two later steps,
"connect your agent to our MCP server" and "add the Claude connector": both are new entries,
with no API change ([§ 12](#12-room-for-later-steps)).

## 2. Stepper (step breadcrumb) — **built: `StepNav`**

Source: `scenes/onboarding/welcome/WelcomeSetupSteps.tsx`.

| Aspect     | Source                                                                       | Interlace                                                                |
| ---------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| DOM        | `<ol>`, one `<li>` per step, `aria-current="step"` on the active one         | `<nav aria-label>` › `<ol>` › `<li>`; `aria-current="step"` on current   |
| Marker     | done: check-circle icon (`aria-label="Done"`); others: number in a circle    | done: check; skipped: dash; others: the number; all `aria-hidden`        |
| States     | done, current, upcoming                                                      | `complete`, `current`, `upcoming`, **`skipped`** (new), plus `optional`  |
| State text | icon label only                                                              | sr-only "(Completed)", "(Current step)", "(Skipped)" from `labels`       |
| Current    | accent border + raised surface; accent-filled number                         | `border-primary bg-card`; marker `bg-primary text-primary-foreground`    |
| Upcoming   | default border; muted-fill number                                            | `border-border`; marker `bg-muted text-muted-foreground`                 |
| Layout     | 1 column, 3 columns from a 32rem container                                   | 1 column at 320px; a row from `sm` (mobile-first)                        |
| Click      | none                                                                         | completed and skipped steps are buttons when `onStepChange` is set       |
| Motion     | none                                                                         | colour/border `transition-colors duration-(--duration-base) ease-move`  |
| Hover      | none                                                                         | clickable rows: `hover:bg-muted`; same response on `focus-visible`      |
| Focus      | browser default                                                              | the DS focus ring on the step button                                     |
| Keyboard   | none                                                                         | Tab to each clickable step, Enter/Space jumps; others are not tabbable   |

## 3. Choice cards (goal grid, product grid) — **composed: `ChoiceCardGroup`**

Source: `scenes/onboarding/flows/control/productSelection/ProductSelection.tsx`, `ControlOnboarding.scss`.

| Aspect      | Source                                                                       | Interlace                                                        |
| ----------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| DOM         | a clickable card: centred icon, `h3` name, muted one-line description        | `ChoiceCard` (radio or checkbox semantics from Base UI)          |
| Grids       | goals: 1 → 3 columns; products: 2 → 3 → 4 columns, small gap                 | `ChoiceCardGroup layout="grid"`                                  |
| Selected    | the card's "focused" outline                                                 | `data-checked` ring, check mark in the corner                    |
| Hover       | the card's hover lift, turned off by `hover:transform-none`                  | border/background colour change, no lift                         |
| Disabled    | not in this file                                                             | `disabled` on the card                                           |
| Surface     | translucent white over a dotted background (light), secondary surface (dark) | `bg-card`; the dotted backdrop is not reproduced (decoration)    |
| More        | "show all (N more)" text button with a chevron, list hidden until clicked    | a `ghost` Button that reveals the rest, or `Collapsible`         |
| Gate        | primary button disabled with the reason "pick at least one"                  | Button `disabled` + the reason as helper text under the footer   |
| Multi-start | "start with" select + "Go" when more than one is picked                      | `Select` beside Continue (composed, not shown in the example)    |
| Back        | "← back" ghost button resets to the goal step                                | StepFooter Back                                                  |

## 4. SDK / framework picker — **composed: `ChoiceCardGroup` + `Input`**

Source: `flows/control/sdks/sdksLogic.tsx`, `sdks/allSDKs.tsx`.

- Data shape: `{ name, key, tags[], recommended?, image, docsLink, searchTerms? }`.
- A search box filters by name or `searchTerms`; a tag filter narrows further; a source select
  appears only when there are more than 5 SDKs from more than 2 sources.
- Choosing an SDK swaps the panel from `options` to `instructions`. On wide screens the two sit
  side by side and the first SDK opens itself.
- Interlace: `Input type="search"` above a `ChoiceCardGroup layout="grid"`, filtered by the
  consumer. Unknown logos fall back to a generic code icon (consumer's `media` slot).

## 5. Install snippet + copy feedback — **composed: `Tabs` + `CodeBlock`**

Source: `flows/control/ProjectTokenSnippet.tsx`, `welcome/WelcomeWizardCallout.tsx`,
`lib/components/CopyToClipboard.tsx`, `lib/utils/copyToClipboard.tsx`.

| Aspect          | Source                                                                         | Interlace                                                               |
| --------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Snippet         | a command block with a copy button and an aria-label on it                     | `CodeBlock title language` with its built-in copy button                |
| Inline token    | mono text in a bordered pill, the whole pill copies on click, tooltip "click to copy" | a one-line `CodeBlock`; a standalone inline copy pill is **missing** |
| Copy success    | an info toast "Copied … to clipboard" with a copy icon                         | the button label flips to "Copied" for 1.5s, announced (no toast)      |
| Copy failure    | warning toast if the clipboard is unavailable (not HTTPS), error toast if it fails | `CodeBlock` keeps the label; `onCopied` is not called              |
| Copy telemetry  | an `onCopy` callback reports which command was copied                         | `CodeBlock onCopied`                                                    |
| Multiple SDKs   | one panel per SDK                                                              | `Tabs` with one `CodeBlock` per tab                                     |
| Decoration      | a rainbow border on the hero command                                          | not reproduced (decoration, brand-specific)                             |

## 6. "Waiting for the first event" — **built: `ListenStatus`**

Source: `flows/control/sdks/RealtimeCheckIndicator.tsx`, `sdks/OnboardingLiveEvents.tsx`,
`welcome/WelcomeInstallCard.tsx`.

| Aspect   | Source                                                                                     | Interlace                                                                     |
| -------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Waiting  | a bordered chip: an 8px accent dot with a 12px ring pinging behind it, "waiting for …"     | `status="waiting"`: primary dot + `motion-safe:animate-ping` ring, `children` |
| Ping     | Tailwind `animate-ping`: 1s, `cubic-bezier(0,0,0.2,1)`, infinite, scale 2, fade to 0      | same utility, only under `motion-safe:`; reduced motion shows a still dot     |
| Received | success check + "installation complete", then the latest event chip (fixed width, truncated, timestamp) | `status="received"`: success check; `detail` slot for the event chip |
| Error    | an ad-blocker warning box (warning border + tint, warning icon)                            | `status="error"`: destructive icon + text; `detail` for the fix               |
| Alt form | a spinner with "listening for your first event" in a card footer                           | `waiting` with `indicator={<Spinner decorative />}`                           |
| Callback | `onComplete` fires once on the waiting → complete edge                                      | consumer watches its own data; ListenStatus only renders the state            |
| A11y     | none                                                                                       | `role="status"` + `aria-live="polite"`: the change is announced               |
| Layout   | chip, `w-72` event row                                                                     | inline-flex chip; `min-h` reserved so the swap does not shift layout (CLS 0)  |

## 7. Config rows — **composed: `Switch` + `Label` rows, `Separator` between**

Source: `flows/control/OnboardingProductConfiguration.tsx`, `OnboardingProductConfigurationOption.tsx`.

- Each row: a bold label tied to its control with `htmlFor`, a short description, and either a
  switch or a select on the right. Rows are split by a divider with vertical margin.
- A row the reader may not change is disabled with the reason "ask an admin" as helper text.
- Interlace: `Label` + `Switch` (or `Select`) in a `Stack`, `Separator` between rows.
  The example ships two rows.

## 8. Step footer — **composed: `Button` row**

Source: `flows/control/OnboardingStep.tsx`.

| Slot       | Source                                                                    | Interlace                                                       |
| ---------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Layout     | `mt-6 flex flex-wrap items-center justify-end gap-2`                      | `flex flex-wrap items-center justify-end gap-2`                 |
| Back       | secondary button with a left arrow, disabled while an advance is pending  | `Button variant="outline"`, `disabled` while pending           |
| Start slot | free slot at the start of the footer                                      | any node before the buttons                                     |
| Skip       | "skip for now", or "skip and finish" on the last step; shows loading      | `Button variant="ghost" loading`                                |
| Continue   | primary, right arrow unless last step ("finish"); disabled with a reason  | `Button loading`; the reason as helper text                     |
| Pending    | the pending flag clears itself after 5s so a dead click cannot stick      | the consumer's `loading` state; the example clears on resolve   |

Not a new component: it is four Buttons in a row, and `MultiStepForm` already owns a
Back/Continue footer for form flows. A `StepFooter` would only rename `Button`.

## 9. Setup checklist (quick-start panel) — **already built: `SetupChecklist` + `SetupTask`**

Source: the activation side panel (`layout/navigation-3000/sidepanel/panels/activation/`) was not
in the public tree at read time. Interlace already ships this pattern
(`patterns/setup-checklist.tsx`), so nothing new was built for it.

| Aspect      | Interlace (shipped)                                                                          |
| ----------- | -------------------------------------------------------------------------------------------- |
| DOM         | `<section>` named by its `h2` › count in words + `progressbar` › `<ol>` of `SetupTask` (`li`) |
| Task states | done / not done; the first undone task is "next" (`aria-current="step"`, `data-next`)        |
| Marker      | done: tick in a primary circle; next: 2px primary ring; others: input-colour ring            |
| Task body   | title, optional `description` and `action`, shown on the next task (`expand="all"` opens all) |
| Completion  | every task done: `completeTitle` / `completeDescription`, optional `onDismiss`               |
| Motion      | the bar grows and a fresh tick pops in on `--duration-medium` / `ease-enter`; reduced motion: none |
| A11y        | "Done" in words on each done task; the count sits in a polite live region                     |
| Control     | tasks are children; the consumer owns `done`                                                  |

Gap (missing): no `skipped` or `locked` task state. A later step that waits on another (the MCP
step needs the install first) shows as a plain undone task until then.

## 10. Success moment — **composed: `Celebrate` + `CelebrateCheck`**

Source: `welcome/WelcomeCelebration.tsx`, `welcome/WelcomeProductReady.tsx`,
`lib/components/Hogfetti/Hogfetti.tsx`.

| Aspect     | Source                                                                                                 | Interlace                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Trigger    | fires once per product, the first time it is seen ready                                                | `Celebrate play` changes to a new value (never on first render)        |
| Effect     | image confetti: 60 particles from a random point in the top half; speed 2–7px/frame in a random direction; gravity +0.1/frame; air drag ×0.99; size 20–60px; linear fade over 2000ms; rAF loop; fixed full-screen layer | rays + a ring burst out of the element, 600ms, `transform`/`opacity` only; the check draws in 300ms; success tone; optional haptic tap |
| Reduced    | skipped under `prefers-reduced-motion`                                                                  | skipped under reduced motion (Celebrate already does this)          |
| Ready card | illustration, `h2` "… is set up", a short "try first" list of bordered rows, primary "open …" button   | `CelebrateCheck` + `Typography h2` + a list + `Button`              |
| Confetti   | —                                                                                                      | full-screen particle confetti is **missing** (Celebrate is local)   |

## 11. Loading, empty, toasts, shortcuts

| Element          | Source                                                                                        | Interlace                                                       | Status   |
| ---------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------- |
| Loading          | a large spinner centred in a `min-h-60` box, `role="status"`, label "Loading"; no skeletons    | `Skeleton` in the shape of the card grid (better: no shift); `Spinner` for short waits | composed |
| Empty state      | a product that has no data yet shows its empty state with skip disabled                       | `EmptyState` with an install CTA                               | composed |
| Toasts           | copy success (info), clipboard unavailable (warning), copy failed (error)                     | `Toast` tones `info` / `warning` / `danger`, when a flow needs them | composed |
| Keyboard         | no custom shortcuts; Enter/Space and Tab come from buttons and the browser                    | same; `Kbd` documents any shortcut a consumer adds             | composed |
| Background       | dotted radial grid + vertical gradient behind the flow (from 640px)                           | not reproduced (decoration)                                     | skipped  |
| Invite teammates | email rows, validation reasons, invite links when email is off                                | not built: Ringo's flow has no invite step yet                  | skipped  |

## 12. Room for later steps

Ringo's onboarding will add two steps: "connect your agent to our MCP server" and "add the
Claude connector". Both fit the shipped API as data:

```tsx
const steps = [
  { id: 'install', title: 'Install the action', status: 'complete' },
  { id: 'verify', title: 'Run the first scan', status: 'current' },
  { id: 'mcp', title: 'Connect your agent', status: 'upcoming', optional: true },
  { id: 'connector', title: 'Add the Claude connector', status: 'upcoming', optional: true },
];
<StepNav steps={steps} aria-label="Setup" />
<SetupChecklist title="Get started">
  {steps.map((s) => <SetupTask key={s.id} title={s.title} done={s.status === 'complete'} />)}
</SetupChecklist>
```

Each later step's body is the same kit: a `CodeBlock` with the config to paste, and a
`ListenStatus` that waits for the first call from the agent or connector.

## 13. API (RFC) of the built parts

```ts
// patterns/step-nav.tsx ('use client' — clickable steps)
type StepNavStatus = 'upcoming' | 'current' | 'complete' | 'skipped';
type StepNavStep = { id: string; title: React.ReactNode; status: StepNavStatus; optional?: boolean };
type StepNavProps = Omit<React.ComponentProps<'nav'>, 'children'> & {
  steps: readonly StepNavStep[];
  /** Makes complete and skipped steps buttons. */
  onStepChange?: (id: string) => void;
  labels?: Partial<{ complete: string; current: string; skipped: string; optional: string }>;
};

// patterns/listen-status.tsx (server component)
type ListenStatusProps = React.ComponentProps<'div'> & {
  status: 'waiting' | 'received' | 'error';
  /** The sentence: "Waiting for the first event". */
  children: React.ReactNode;
  /** Replaces the default waiting dot, e.g. <Spinner decorative />. */
  indicator?: React.ReactNode;
  /** Under the sentence: the latest event, or how to fix an error. */
  detail?: React.ReactNode;
};
```

Keyboard: StepNav — Tab reaches each clickable step, Enter/Space activates; upcoming and current
steps are not focusable. ListenStatus has no keyboard of its own.

The composed example is the `Pages/Onboarding` story in `apps/storybook`. The inventory of
what Interlace has for onboarding, built and missing, is [component-inventory.md](./component-inventory.md).
