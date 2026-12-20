# Onboarding flow breakdown: question-per-screen personalisation

A second teardown, beside [onboarding-breakdown.md](./onboarding-breakdown.md), of how an
API-tool web app onboards a new user. The reference was Postman's in-app user onboarding,
walked in a signed-in browser on 2026-12-16 (dark theme, 864×941 viewport). Its code is
closed, so nothing here is read from source. Everything comes from what renders: computed
styles, `document.getAnimations()`, and the accessibility tree. We take behaviour, layout and
measured values. We do not take its CSS, markup, images, logo, palette or copy. The copy
below is paraphrased. Every colour, radius, duration and easing maps to an Interlace token.

The look-only pass stopped at the final submit. The account owner then finished the flow, so
§ 16 covers where it lands: the new workspace and the home page. The screens between the
submit and the workspace were not captured; § 16 says what that leaves out.

**Status key:** **built** = shipped in this package, **composed** = no new component,
assembled from parts we already had, **missing** = not built (spec given).

## 1. The flow at a glance

```text
  Intro + Q1 (yes/no) ──▶ [yes] Desktop-app card ──▶ "continue on web" ─┐
        │                                                               │
        └──[no]─────────────────────────────────────────────────────────┴─▶ Profile ──▶ Workspace
                                                                         (name, goal, role, team size)
```

| Phase   | Shows                                                        | Moves on when                                  |
| ------- | ------------------------------------------------------------ | ---------------------------------------------- |
| Intro   | time estimate + step count, title, one yes/no question       | an answer is clicked (no Continue button)      |
| Branch  | a card offering the desktop app, two download buttons        | "continue on web" (or a download)              |
| Profile | name input, "I'd like to … as a …" sentence, team-size chips | every field filled → the CTA fades in, clicked |

What stands out against the analytics-product flow in #607:

- **One question per screen, auto-advance.** Answering is the navigation. There is no
  Continue on the intro, and no step breadcrumb. An up-chevron at the top goes back.
- **The time cost is stated up front.** A meta row before the title gives the minutes and the
  number of steps.
- **Personalisation is a sentence, not a form.** Goal and role are two selects inside one
  sentence ("I'd like to [goal] as a [role]"), so the answer reads back as a statement.
- **The CTA is hidden until it can succeed.** No disabled button, no error text. The submit
  fades in once the last required field is filled.
- **No card around the flow.** One 444px column sits on the page over a faint warm gradient.

## 2. Page and column — **composed: `Container` + `Stack`**

| Aspect    | Source (measured)                                                 | Interlace                                                                                |
| --------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Backdrop  | flat dark surface + a full-page 48° gradient wash at ~15% alpha   | `bg-background`; the wash is decoration and is not reproduced                            |
| Logo      | 32×32 mark, top-left at 24px                                      | `BrandLogo` / `Wordmark`, `p-6`                                                          |
| Column    | 444px wide, centred, starts ~95px from the top, no card or border | `Stack gap="6"` in `max-w-md mx-auto` (28rem; `Container` sizes start at prose), `pt-24` |
| Base type | 12px body, 166/255 grey for muted text                            | `text-sm` body, `text-muted-foreground` (we keep AA at 14px+)                            |

## 3. Intro meta row (time + step count) — **composed: icon + `text-xs` pair**

| Aspect | Source (measured)                                      | Interlace                                                                      |
| ------ | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| DOM    | two icon+text pairs, ~14px icons, 10px/16px muted text | `<p>` with two `<span>`s, icons `aria-hidden`, `text-xs text-muted-foreground` |
| Copy   | "N min" and "N steps"                                  | the same two facts; the step count comes from the steps array length           |
| Why    | sets the time cost before asking anything              | keep it: it costs one line and answers "how long will this take?"              |

## 4. Title and lead — **composed: `Typography`**

| Aspect | Source (measured)                          | Interlace                                |
| ------ | ------------------------------------------ | ---------------------------------------- |
| Title  | 24px/28px, weight 600, an emoji at the end | `h1`, `text-2xl font-semibold`; no emoji |
| Lead   | 15px/20px, weight 400, muted               | `p`, `text-base text-muted-foreground`   |
| Tone   | short, friendly, "get you working fast"    | same register: one line each, verb first |

## 5. Yes/no question with auto-advance — **missing: `QuestionStep`**

| Aspect   | Source (measured)                                                                    | Interlace                                                            |
| -------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| DOM      | `h3` question (13px/600), muted 12px help with one bold product term, 2 buttons      | `fieldset` › `legend` + description › `ToggleGroup` (single)         |
| Buttons  | 56×42 / 52×42, 13px, 1px border at 59/255 grey, radius 6px, `12px 16px` pad, 6px gap | `ToggleGroupItem variant="outline" size="lg"`, `gap-2`, `rounded-md` |
| Selected | after going back, the chosen answer carries a blue 1px border                        | `data-pressed`: `border-primary`                                     |
| Hover    | none (background unchanged, transition `all 0s`)                                     | `hover:bg-muted`, `transition-colors duration-(--duration-base)`     |
| Advance  | the click itself moves to the next screen                                            | `onValueChange` → `next()`; Enter/Space on the focused item          |
| Help     | "optional, add it later" reassurance in the help text                                | keep: say what is optional in the description, not in a tooltip      |

**Spec (missing):** `QuestionStep` = `{ id, question, description?, options[], onAnswer }`
rendering a `fieldset` with a single-select `ToggleGroup`. Picking an option calls `onAnswer`
and the parent advances. Focus moves to the next step's legend on advance (`tabIndex=-1` +
`focus()`), so screen-reader users hear the new question.

## 6. Step transition (vertical slide) — **missing: part of `QuestionFlow`**

Measured with `document.getAnimations()` on an answer click:

| Aspect  | Source (measured)                                                                         | Interlace                                                                                      |
| ------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Exit    | back-chevron container: `visibility` over 200ms `ease`                                    | `duration-(--duration-medium)`                                                                 |
| Enter   | new step: `opacity` 0→1 over 500ms linear                                                 | `opacity` over `--duration-slow` (400ms) `ease-enter`                                          |
| Move    | the column: `translateY(0 → −142px)` over 750ms `cubic-bezier(.25,.1,.25,1)` (CSS `ease`) | `translate-y` over `--duration-slow` `ease-move`; 750ms is too long for a step the user caused |
| Reduced | not observed                                                                              | `motion-reduce:` cross-fade only, no translate                                                 |
| Meaning | the column scrolls up: the answered question leaves through the top                       | same: motion says "this moved on", and Back reverses the direction                             |

**Spec (missing):** `QuestionFlow` = an ordered list of steps (`QuestionStep` or any node),
one shown at a time, with `next()`/`back()` and branching by answer
(`next: (answer) => stepId`). The up-chevron Back sits above the column, hidden on the first
step. Direction-aware slide as above. It is `MultiStepForm` without the stepper and footer, so
build it as a `variant="conversational"` of `MultiStepForm` rather than a new pattern if its
state model fits.

## 7. Back control (up-chevron) — **composed: `Button variant="ghost" size="icon"`**

| Aspect | Source (measured)                                                           | Interlace                                                                                                                                      |
| ------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| DOM    | 32×32 icon buttons "Go back" / "Go forward", chevrons up/down               | `Button size="icon" variant="ghost" aria-label="Back"`                                                                                         |
| Show   | `visibility: hidden` on the first step; container fades over 200ms ease-out | stay mounted; `opacity-0 pointer-events-none` + `aria-hidden` when `!canGoBack`, `transition-opacity duration-(--duration-medium)` so it fades |
| Down   | a down-chevron under a step already answered returns forward                | skip: Back plus re-answering covers it                                                                                                         |

## 8. Branch card (desktop app offer) — **composed: `Card` + `FeaturedIcon` + `Button`**

Shown only after "yes" to the local-folder question, because that feature needs the desktop app.

| Aspect    | Source (measured)                                                        | Interlace                                                     |
| --------- | ------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Card      | 444×318, flat surface, 0.5px border, radius 6px, 24px padding, no shadow | `Card` (`p-6`, `rounded-md`, `border`)                        |
| Art       | 64×55 spot illustration above the title                                  | `FeaturedIcon size="lg"`, an icon, not an illustration        |
| Title     | 15px/20px/600                                                            | `CardTitle`, `text-base font-semibold`                        |
| Primary   | full width, 30px tall, brand fill, 12px/600; hover darkens ~7%           | `Button` default, `w-full`; hover from the variant            |
| Secondary | full width, grey fill (59/255), hover lightens to 107/255                | `Button variant="secondary" w-full`                           |
| Detect    | the primary button names the detected OS and chip                        | same: detect, then offer the others as small links under it   |
| Legal     | 10px line with policy links                                              | `text-xs text-muted-foreground` with `Link`s                  |
| Escape    | "continue on web" text button under the card, then a down-chevron        | `Button variant="link"`; the user is never stuck on the offer |

## 9. Name input (prefilled) — **composed: `Input` + `Label`**

| Aspect | Source (measured)                                             | Interlace                                                         |
| ------ | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| Box    | 444×40, raised fill (43/255), 1px border (48/255), radius 6px | `Input` (`h-10`, `bg-muted/40`, `rounded-md`)                     |
| Text   | 12px, padding `0 12px 0 8px`                                  | `text-sm px-3`                                                    |
| Motion | `border-color, box-shadow` 200ms `ease-in-out`                | `transition-[border-color,box-shadow] duration-(--duration-base)` |
| Value  | prefilled from the account name                               | prefill from the account; the user only confirms                  |

## 10. Goal + role sentence — **composed: `Label` + two `Select`s**

The question reads as one sentence: "I'd like to [goal ▾]" on one line, "as a [role ▾]" on the next.

| Aspect     | Source (measured)                                                                                                  | Interlace                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Layout     | the sentence words sit left of each select (386px wide); selects left-aligned                                      | `grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-2`                   |
| Trigger    | 40px tall, flat fill, 1px border at 82/255 grey, radius 6px, placeholder at 107/255                                | `SelectTrigger` (`h-10`); placeholder `text-muted-foreground`              |
| Focus      | border + `inset 0 0 0 1px` ring in blue (58,130,230)                                                               | the DS focus ring (`focus-visible:ring-2 ring-ring`)                       |
| Motion     | trigger `border-color, box-shadow` 200ms ease-in-out; chevron colour 150ms                                         | `duration-(--duration-base)`                                               |
| Menu       | same width as the trigger, radius 6px, no padding, hairline outline + `0 16px 24px -8px` shadow, no open animation | `SelectContent` (popover shadow; its own enter motion stays)               |
| Goal items | 7 options, each 54px tall: 16px icon, title 12px/20px white, one-line description 11px/16px muted                  | `SelectItem` with an icon + title + description: **missing** two-line item |
| Role items | 9 options, 28px tall, plain text, ends with "Other"                                                                | `SelectItem`                                                               |
| Highlight  | row fill at 48/255 grey, radius 6px                                                                                | `data-highlighted:bg-muted rounded-sm`                                     |
| Selected   | the chosen goal shows its icon inside the trigger                                                                  | `SelectValue` renders the item's icon + title                              |

Goal options, paraphrased: test or debug an API; build on a third-party API; design a new API;
document and share APIs; set up a team; run an organisation-wide API programme; evaluate the
product. Role options: developer, engineering executive, architect, student/educator, QA,
product/programme manager, DevOps/platform, engineering manager, other.

Picking a goal did not change the other fields on this screen. Whatever it personalises
happens after the submit.

**Spec (missing):** a `description` slot and an `icon` slot on `SelectItem`
(`<SelectItem value icon={<Icon/>} description="…">Title</SelectItem>`), laid out as
`grid-cols-[auto_1fr]`, title `text-sm`, description `text-xs text-muted-foreground`. The
trigger shows icon + title only.

## 11. Team-size chips — **composed: `ToggleGroup` (single)**

| Aspect   | Source (measured)                                             | Interlace                                                    |
| -------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| Layout   | 4 equal chips in a row, each ~107×40                          | `ToggleGroup` with `grid grid-cols-4 gap-2` (2×2 below `sm`) |
| Chip     | 11px/16px, 1px border at 59/255 grey, radius 6px, 8px padding | `ToggleGroupItem variant="outline"`, `text-sm`               |
| Selected | border turns blue (58,130,230); fill unchanged                | `data-pressed:border-primary`                                |
| a11y     | plain `<button>`s with no `aria-pressed` and no group role    | Base UI gives `role="group"` + `aria-pressed`                |

## 12. Submit that appears when ready — **composed: `Button` + opacity transition**

| Aspect | Source (measured)                                                                                   | Interlace                                                                                                                                                    |
| ------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Button | 452×32, brand fill, 12px/600, radius 6px, `0 12px` padding                                          | `Button size="lg" className="w-full"`                                                                                                                        |
| Reveal | parent `opacity 0 → 1`, `visibility hidden → visible`, 200ms ease-out, once every field has a value | `data-ready` on the wrapper; `transition-opacity duration-(--duration-medium) ease-enter`                                                                    |
| Why    | no disabled state, no "fill in all fields" message                                                  | keep the fade-in as emphasis, but render the button from the start, disabled with its reason as helper text, so keyboard and screen-reader users can find it |

## 13. Copy tone

Second person, short, warm. Every line answers a question the user has right then: how long
this takes, what an option does, what is optional. Product terms are bolded once, in the help
text, not explained in tooltips. We keep the register and write our own lines.

## 14. Next to the analytics flow (#607)

| Point               | Analytics flow (#607)    | This flow                     | Take for Ringo                                                     |
| ------------------- | ------------------------ | ----------------------------- | ------------------------------------------------------------------ |
| Progress shown      | `StepNav` breadcrumb     | "N steps" in a meta line      | both: meta line on the intro, `StepNav` once setup starts          |
| Advance             | Continue button per step | the answer advances           | auto-advance for single-choice questions only                      |
| Asks about the user | goal, then products      | name, goal, role, team size   | goal + role in one sentence; skip team size until billing needs it |
| Invalid submit      | disabled + reason        | the CTA is hidden until ready | disabled + reason (visible, accessible)                            |
| Branching           | none                     | yes → app download card       | use it for "self-hosted runner? → docs card"                       |
| Install + verify    | snippet + `ListenStatus` | not in this flow              | #607's install and verify steps stay                               |

For Ringo: open with this flow's intro and the goal/role sentence (two questions, under a
minute), then hand over to #607's install → `ListenStatus` → checklist. The MCP and Claude
connector steps from #607 § 12 slot in after verify, unchanged.

## 15. What to build

| Item                                                                          | Where                                 | Size   |
| ----------------------------------------------------------------------------- | ------------------------------------- | ------ |
| `SelectItem` icon + description                                               | `primitives/select.tsx`               | small  |
| `QuestionStep` + `QuestionFlow` (or `MultiStepForm variant="conversational"`) | `patterns/`                           | medium |
| Ready-reveal for the submit                                                   | an example in the story, no component | none   |

## 16. Where it lands — **composed: `Dialogue`, `EmptyState`, `Tabs`, `Textarea`**

The submit opens a ready-made workspace, not a checklist. The personalisation answers show up
as an AI prompt, not as a list of tasks to tick.

| Part                  | Measured                                                                                      | Interlace                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Workspace shell       | three panes: resource tree (left), overview doc (centre), assistant chat (right, open)        | app layout; no change                                                                       |
| Resource tree         | collapsed groups, uppercase 11px labels; one sample spec pre-created                          | `Accordion` or tree; the pre-created item is the "something to click" on day one            |
| Overview title + meta | workspace name as page title; owner avatar, created time; "add a short summary" placeholder   | `Typography` + inline-edit placeholder in `text-muted-foreground`                           |
| First actions         | three 24px outline buttons, `rounded-md` (6px), `px-2`, `text-xs`: README, write with AI, pin | `Button variant="outline" size="sm"`; the AI one as `variant="link"`                        |
| Assistant input       | focused on arrival with a visible focus ring; model picker under it                           | `Textarea` + `focus-visible:ring-ring`; focus on arrival only when it is the page's one job |
| Footer nudge          | "need help with next steps?" text button, bottom left                                         | `Button variant="ghost" size="sm"`                                                          |
| Home: greeting        | the user's name in the heading, 13px/600                                                      | `Typography variant="h4"`                                                                   |
| Home: assistant card  | one bot message, then three suggestion chips (12px) under an 11px/600 muted label             | `Dialogue` with `dialogue-suggestions`; no new part                                         |
| Home: send            | "let's go" stays muted (grey text) until the input has text                                   | `Button` disabled until non-empty; keep it visible                                          |
| Home: attention panel | empty state: emoji, 12px/600 "all caught up", one muted sentence on what will appear          | `EmptyState` (`patterns/empty-state.tsx`)                                                   |
| Home: recents         | "pick up where you left off" with Recents / Favorites tabs                                    | `Tabs` (`primitives/tabs.tsx`)                                                              |
| Home: activity feed   | public posts from followed workspaces, reactions, view counts                                 | skip for Ringo                                                                              |

**The sample spec, opened.** The pre-created item opens on a rendered docs preview, not the
raw file: a 13px/600 pane label, the API title at 18px/600 with a 10px uppercase format badge
(4px radius) beside it, the version in 12px mono muted, then a one-line description at 13px. A
right-hand rail of 40×24 icon toggles (6px radius, the active one filled) switches the pane
between AI, variables, comments, preview, changelog and info. Maps to `Typography` (h2, muted
mono), `Badge` for the format, and `ToggleGroup` with icon-only items for the rail. For Ringo
the sample finding should open the same way: rendered summary first, raw detail one toggle away.

**Not captured:** the screens between the final submit and the workspace (two of the four steps
the flow counts). They ran in the owner's own session, so no timings or layout were measured.
If they matter for Ringo, walk them again on a fresh test account.

**Take for Ringo:** land in a real, pre-filled project (one sample finding), not an empty one,
and turn the goal answer into the assistant's first suggestions. #607's `SetupChecklist` still
covers install and verify; Ringo uses this flow's landing only after verify is green.
