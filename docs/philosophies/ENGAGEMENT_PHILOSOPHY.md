# Engagement & Funnel Philosophy

A sibling of [UX_PHILOSOPHY.md](./UX_PHILOSOPHY.md), [MOTION_PHILOSOPHY.md](./MOTION_PHILOSOPHY.md)
and [CTA_PHILOSOPHY.md](./CTA_PHILOSOPHY.md). Those say how a page works, moves and asks. This one
says **in what order** an Interlace app earns a reader's attention, delights them, and then asks
for anything: twenty years of engagement, delight and funnel doctrine (NN/g, Fogg, Norman, Walter,
McClure's AARRR, the aha-moment tradition, Material and HIG motion, WCAG, the dark-pattern
literature and regulators), and what leading open-source design-system teams (Carbon, Atlassian,
Primer, Storybook, Emil Kowalski) actually enforce. Every rule below is a check, not a mood.

Where this doc and a sibling disagree, the sibling wins on its own topic (MOTION on durations, A11Y
on WCAG levels); this doc adds the funnel order and the rules no sibling states.

---

## The core rule

> **Earn delight, then monetize without manipulating.** Usable first, delightful second, persuasive
> last, and persuasion never past the line the dark-pattern literature and regulators draw.

Walter's hierarchy (2011) stacks functional, reliable, usable, pleasurable; NN/g (2017) puts it as
"a product can be delightful only if it is usable". Fogg (2009) says a behavior needs motivation,
ability and a prompt at once, so a prompt shown before the reader has value is noise. The FTC
(2022), the EU DSA (2022, Art. 25) and Brignull's taxonomy (2010) mark where persuasion becomes
manipulation. For a security brand that sells consulting, the honest interface is the sales asset:
the credibility that sells the work is the credibility an honest page builds.

## Principles

1. **The first value is free and immediate.** A fresh visitor sees a real result (a rendered
   chart, a working component) with no signup and no blocking dialog. _Mechanics:_ ENG-1, ENG-11.
   _Measure:_ median seconds from landing to first result.
2. **Activation is a declared event, not a feeling.** Each app names the action that predicts a
   return visit in its `ENGAGEMENT.md` and emits it from code. _Mechanics:_ ENG-8 to ENG-10.
   _Measure:_ `scripts/check-engagement.mjs` rule B; the cohort analysis in ENG-10.
3. **One primary call to action per view.** _Mechanics:_ ENG-2, ENG-30; `CTA_PHILOSOPHY`.
   _Measure:_ rule G counts `data-cta="primary"`: at least one per app, never two in a file.
4. **One signature motion, earned and reversible.** Delight lives in a small number of moments
   (a count-up, a chart that draws in), each under the token scale, interruptible, and identical in
   end state under `prefers-reduced-motion`. _Mechanics:_ ENG-74 to ENG-79, ENG-81 to ENG-95.
   _Measure:_ rule A; reduced-motion stories.
5. **Referral is the URL.** Every state is a shareable link that reloads to the same result.
   _Mechanics:_ ENG-39 to ENG-44.
6. **Revenue sits after value and is labelled.** Sponsor and consulting prompts come after the
   result, are marked as such, are declined once and not re-asked. _Mechanics:_ ENG-45 to ENG-53.
7. **Dark patterns are a floor, not a taste.** Preselection, confirmshaming, fake urgency, fake
   social proof and comparison prevention are bugs. _Mechanics:_ ENG-54 to ENG-66.

## How this gets used

- **New app:** add `apps/<app>/ENGAGEMENT.md` with `Activation event:` and `Primary CTA:` lines
  before the first page ships. `npm run check:engagement` fails until it exists (rule B), in the
  pre-push hook and in CI.
- **New animated component:** if it animates from JavaScript it reads `useReducedMotion`
  (`packages/ui/src/lib/use-reduced-motion.ts`); CSS and Tailwind animation is covered by the
  preflight clamp (`packages/ui/styles/page/preflight.css`). Rule A fails otherwise.
- **New rule:** append the next `ENG-n` row with its source and year, or mark it
  `| inference | hypothesis |`. Rule C fails on a gap, a repeat or an unsourced row.
- **Known gaps** are listed in `scripts/check-engagement.allow.json`, each tied to
  [gaps.md](../intents/engagement-doctrine/gaps.md); an entry that starts passing fails until it
  is removed, so the list only shrinks.
- **Evidence tags.** _verified_: read from a primary page; _secondary_: rests on a summary or an
  unretrieved primary; _hypothesis_: a derived rule or a design-choice threshold, to be measured
  before it is defended. Check types: _auto_ (a check names the rule:
  lint, test, story, Playwright, axe, Lighthouse), `planned (<intent>)` (the check is designed in
  `docs/intents/<intent>/`, not built yet) or _review_ (a human signs it off); rule H fails an
  _auto_ that no check names. Read dates are 2026-12 unless a year is given.

The research behind this (sources, quotes, conflicts) is summarized in the intent:
[docs/intents/engagement-doctrine/intent.md](../intents/engagement-doctrine/intent.md).

---

## Rule catalogue

Evidence tags: **verified** means the principle or number was read from a primary page in this research; **secondary** means it rests on a summary, retelling or an unretrieved primary; **hypothesis** means a derived rule or design-choice threshold. "(hypothesis)" in a rule marks a threshold that is a design choice. Check types: **auto** (lint, unit or component test, Storybook, Playwright, axe, Lighthouse CI) or **review** (human sign-off, PR template, design review).

### Acquisition and first impression

| ID    | Rule (checkable)                                                                                                                                                                                          | Sources                                                         | Evidence   | Check                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------- | ------------------------------ |
| ENG-1 | A fresh browser context sees a rendered comparison chart with no signup, login, paywall or blocking dialog, reached in at most 1 interaction from `/` (hypothesis); popular pairs are pre-rendered links. | Fogg 2009; Bush 2019; Mathur et al. 2019; OpenView 2022         | secondary  | planned (performance-budget)   |
| ENG-2 | Each page has exactly one primary CTA (`data-cta="primary"`); other actions use a secondary style.                                                                                                        | NN/g Nielsen 1994/2020 H4 1994/2020; internal design convention | hypothesis | auto                           |
| ENG-3 | UI copy uses ecosystem vocabulary (package, version, weekly downloads) with no internal jargon or bare error codes; a glossary tooltip exists for any security term.                                      | Nielsen 1994/2020 (H2)                                          | verified   | review                         |
| ENG-4 | Every landing session is tagged with a source; the acquisition report ranks channels by activation rate, not raw sessions.                                                                                | McClure 2007; Built In summary                                  | secondary  | planned (activation-telemetry) |
| ENG-5 | Usability tests report task success and time-on-task alongside satisfaction ratings.                                                                                                                      | NN/g 2024 (Kurosu and Kashimura 1995)                           | verified   | review                         |
| ENG-6 | Each page serves one purpose; a comparison page contains no unrelated widgets above the chart.                                                                                                            | Laubheimer 2017; Nielsen 1994/2020 H8                           | verified   | review                         |
| ENG-7 | A route's first meaningful content is visible from server-rendered HTML (static chart or table) before JS hydration.                                                                                      | web.dev CWV 2025; inference                                     | hypothesis | planned (performance-budget)   |

### Activation and the aha moment

| ID     | Rule (checkable)                                                                                                                                                                                                                                                    | Sources                                                         | Evidence   | Check                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------- | ------------------------------- |
| ENG-8  | The activation event (name, trigger, window) is defined in one file and emitted by code; doc and code names must match. Starting definition (hypothesis): chart rendered plus one further action (swap package, copy share link, open details) in the same session. | Chen c. 2013; McClure 2007; Rework                              | secondary  | auto                            |
| ENG-9  | Each AARRR stage has one named metric and one event in the events schema (acquisition: sessions by source; activation: ENG-8; retention: returning visitors at 7 and 28 days; referral: non-self share-link opens; revenue: inquiry and sponsor clicks).            | McClure 2007                                                    | secondary  | planned (activation-telemetry)  |
| ENG-10 | The activation definition is validated by a dated cohort analysis in the repo (activated users return more than others), re-run quarterly.                                                                                                                          | Chen c. 2013                                                    | secondary  | review                          |
| ENG-11 | Median seconds from landing to first rendered chart is measured and reported; budget median under 10 s, p90 under 30 s (hypothesis).                                                                                                                                | Rework (TTV definition, read 2026); inference                   | hypothesis | planned (activation-telemetry)  |
| ENG-12 | Every data component has loading, empty, error and populated stories; the empty state says why and offers a next action; zero-results differs from loading and error states.                                                                                        | Kaplan 2021; Nielsen 1994/2020 H1, H9                           | verified   | planned (data-states)           |
| ENG-13 | "No data" or "no results" text never renders while a request is in flight.                                                                                                                                                                                          | Kaplan 2021                                                     | verified   | auto                            |
| ENG-14 | Install, badge and embed snippets work copy-paste-run for the viewed packages; no `<package>` or `YOUR_` placeholders; a test renders and fetches them.                                                                                                             | Stripe/Ryan Paul 2022                                           | verified   | planned (shareable-comparisons) |
| ENG-15 | The first task is completable in at most 3 steps (hypothesis) from a prefilled worked example; customizable views offer "reset to defaults".                                                                                                                        | Sierra 2015 (secondary); Lynch report                           | secondary  | planned (interaction-tests)     |
| ENG-16 | Every primary action shows a pressed, loading or disabled state within 100 ms of input under throttled network.                                                                                                                                                     | Nielsen 1993/2014                                               | verified   | auto + review                   |
| ENG-17 | Search updates results or shows a pending state within 1 s of the last keystroke and never blocks typing (input lag over 100 ms fails); no-results echoes the query and suggests alternatives.                                                                      | Nielsen 1993/2014; H9                                           | verified   | planned (data-states)           |
| ENG-18 | Error messages name the problem, avoid bare codes (no `^\w*Error:` or `^\d{3}$` strings) and suggest a fix; charts show a Retry on failure.                                                                                                                         | Nielsen 1994/2020 (H9)                                          | verified   | auto + review                   |
| ENG-19 | Keyboard path: `/` focuses search, arrows move through results, Enter adds a package; a comparison can be produced with no mouse.                                                                                                                                   | Linear (Startupik, secondary, read 2026); WCAG 2.2 (2023) 2.1.1 | secondary  | planned (interaction-tests)     |

### Engagement and delight

| ID     | Rule (checkable)                                                                                                                                                   | Sources                                      | Evidence   | Check                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ---------- | ---------------------------- |
| ENG-20 | A delight feature (animation, playful copy, easter egg) ships only if the surrounding flow passes ENG-12, ENG-16, ENG-18 and ENG-19; PR template carries the gate. | Walter 2011; Fessenden 2017                  | verified   | review                       |
| ENG-21 | No playful copy or animation on error, security-advisory, deprecation or billing surfaces; copy deny-list plus review.                                             | Fessenden 2022                               | verified   | auto + review                |
| ENG-22 | Each interactive component has a microinteraction spec (trigger, rules, feedback, loop or mode, e.g. "added" resets after 2 s, second click removes).              | Saffer 2013 (secondary)                      | secondary  | review                       |
| ENG-23 | Every trigger has non-color, non-motion feedback (text or icon change).                                                                                            | Saffer 2013; WCAG 2.2 (2023) 1.4.1 adjacent  | hypothesis | planned (interaction-tests)  |
| ENG-24 | Only one signature motion moment per page (first chart draw); other motion is feedback only and absent from frequent interactions.                                 | Apple HIG; NN/g 2020                         | secondary  | review                       |
| ENG-25 | Chart configs reject 3D, radial gauges, and pie or donut unless one share dominates (max 3 slices, hypothesis); bars are sorted unless ordered by time.            | Laubheimer 2017                              | verified   | planned (chart-a11y)         |
| ENG-26 | Quantity is encoded by length or 2D position; color never encodes magnitude or order.                                                                              | Laubheimer 2017                              | verified   | planned (chart-a11y)         |
| ENG-27 | Values are readable without hover: axis labels with units, tooltips supplementary.                                                                                 | Nielsen 1994/2020 H6; WCAG 2.2 (2023) 1.4.13 | verified   | planned (chart-a11y)         |
| ENG-28 | Sortable columns show sort state and a stated default; filters appear as chips mirrored in the URL; "clear all" exists.                                            | Nielsen 1994/2020 H1, H6, H7                 | verified   | planned (interaction-tests)  |
| ENG-29 | Destructive or irreversible actions offer undo or confirmation (one story per destructive control).                                                                | Nielsen 1994/2020 H3                         | verified   | auto + review                |
| ENG-30 | One primary button per view region; the same verb names the same action everywhere (copy dictionary check).                                                        | Nielsen 1994/2020 H4                         | verified   | auto + review                |
| ENG-31 | Copy frames user competence ("you compared like a pro"), not product boasts.                                                                                       | Norman 2004; Sierra 2015                     | secondary  | review                       |

### Retention and return

| ID     | Rule (checkable)                                                                                                                                                                                          | Sources                                                                       | Evidence   | Check                           |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- | ------------------------------- |
| ENG-32 | Retention is measured as returning visitors at 7 and 28 days and as repeated comparisons, not logins; a day-30 return benchmark (about 15%, Chen 2021 secondary) is tracked as a reference, not a target. | Chen 2021 (secondary)                                                         | secondary  | planned (activation-telemetry)  |
| ENG-33 | Return mechanisms are utility-based (saved comparisons, README badges, opt-in alerts); none is based on streaks, variable rewards or visit-frequency badges.                                              | Eyal 2014 (unretrieved); Brignull 2010 (deceptive.design, read 2026) taxonomy | secondary  | review                          |
| ENG-34 | Any change to ENG-1 to ENG-19 ships behind a flag with a stated metric and a registry entry (running tests listed in one file).                                                                           | Duolingo 2023; Chen c. 2013                                                   | verified   | planned (activation-telemetry)  |
| ENG-35 | Product states and transition rates (new, returning, reactivated, dormant visitors) are defined in the schema before a retention lever is chosen.                                                         | Duolingo 2023                                                                 | verified   | review                          |
| ENG-36 | Every user-visible change has a dated changelog entry; no gap over 30 days (hypothesis).                                                                                                                  | Linear Method (title only, read 2026)                                         | hypothesis | planned (shareable-comparisons) |
| ENG-37 | A weekly report computes the five AARRR numbers plus median time-to-value; a zero-event day fails a check.                                                                                                | McClure 2007                                                                  | secondary  | planned (activation-telemetry)  |
| ENG-38 | Content is validated in CI: links, canonical URLs, OG tags, structured data, no broken package pages.                                                                                                     | Stripe 2022                                                                   | verified   | planned (shareable-comparisons) |

### Referral and sharing

| ID     | Rule (checkable)                                                                                                                                                                                                  | Sources                                          | Evidence   | Check                           |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------- | ------------------------------- |
| ENG-39 | Every comparison has a canonical URL encoding full state (packages, range, metric); a fresh context loads it to an identical chart (data hash matches).                                                           | Vercel preview URLs (docs, read 2026); inference | hypothesis | planned (shareable-comparisons) |
| ENG-40 | That URL serves `og:image` showing the comparison chart (not a logo), 1200x630, status 200, under 300 KB (hypothesis), with `twitter:card=summary_large_image`; two different comparisons yield different images. | Vercel 2022                                      | verified   | planned (shareable-comparisons) |
| ENG-41 | OG images carry `Cache-Control`, are rendered without headless Chromium, and cold-render in under 1 s (hypothesis).                                                                                               | Vercel 2022                                      | verified   | planned (performance-budget)    |
| ENG-42 | The share control copies the exact URL in one click and emits `share_copied`.                                                                                                                                     | inference                                        | hypothesis | planned (activation-telemetry)  |
| ENG-43 | Badges and embeds link back to the canonical comparison URL.                                                                                                                                                      | inference                                        | hypothesis | planned (shareable-comparisons) |
| ENG-44 | Referral is counted as share-link opens not created by that visitor, plus badge and embed impressions.                                                                                                            | McClure 2007                                     | secondary  | planned (activation-telemetry)  |

### Revenue and monetization

| ID     | Rule (checkable)                                                                                                                                                                                  | Sources                                                                           | Evidence   | Check                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------- | ------------------------------ |
| ENG-45 | Nothing on the comparison itself is paywalled; any pro feature (history, alerts, exports, white-label embeds) is adjacent, labelled, and appears only after the first chart.                      | Socket FAQ; Snyk 2026                                                             | secondary  | planned (fair-funnel)          |
| ENG-46 | The primary CTA on comparison pages links to a consulting, workshop or review inquiry, sits after the chart in DOM order and is never an overlay.                                                 | Socket and Snyk pattern; Fogg 2009                                                | hypothesis | planned (fair-funnel)          |
| ENG-47 | No upgrade, sponsor or inquiry modal on first load; a save or upgrade prompt fires only after a comparison is generated.                                                                          | Fogg 2009                                                                         | verified   | planned (fair-funnel)          |
| ENG-48 | Each prompt has one primary action and a one-line value statement (component props enforce it).                                                                                                   | Fogg 2009 (facilitator)                                                           | verified   | planned (fair-funnel)          |
| ENG-49 | Sponsored content has its own labelled slot, never inside the chart area, carries visible "Sponsored" text, an aria-label and `rel="sponsored"`, and does not share the organic result component. | FTC 2022; Brignull 2010 (deceptive.design, read 2026); Bundlephobia sponsor tiers | verified   | planned (fair-funnel)          |
| ENG-50 | Every outbound revenue link carries a source tag (page type and CTA id) so revenue attributes to a landing source.                                                                                | McClure 2007; inference                                                           | hypothesis | planned (activation-telemetry) |
| ENG-51 | The default-selected tier is free; trial or paid enrolment needs a separate, unchecked, labelled control.                                                                                         | Mathur et al. 2019; Brignull 2010 (deceptive.design, read 2026)                   | verified   | planned (fair-funnel)          |
| ENG-52 | A price shown on the first screen equals the price at the final step and includes every mandatory fee.                                                                                            | FTC 2022; Brignull 2010 (deceptive.design, read 2026)                             | verified   | planned (fair-funnel)          |
| ENG-53 | Sponsor revenue is modelled as cost offset (Bundlephobia's $160 per month goal is 28% funded), not as a core revenue assumption in plans.                                                         | GitHub Sponsors (pastelsky, read 2026)                                            | secondary  | review                         |

### Guardrails: dark patterns

| ID     | Rule (checkable)                                                                                                                                                                                                             | Sources                                                                                 | Evidence   | Check                 |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------- | --------------------- |
| ENG-54 | On every modal, banner and consent UI the dismiss control matches the accept control in tag, size class, weight and contrast of at least 4.5:1.                                                                              | Mathur et al. 2019; Brignull 2010 (deceptive.design, read 2026); CPPA 2024              | verified   | planned (fair-funnel) |
| ENG-55 | Every checkbox or toggle for marketing, sponsor data, newsletter or analytics renders unchecked by default.                                                                                                                  | Brignull 2010 (deceptive.design, read 2026) (preselection); CPRA                        | verified   | planned (fair-funnel) |
| ENG-56 | No countdown or "offer ends" element without a server-side end timestamp; no "only N left" or "N viewing" text from static strings.                                                                                          | Brignull 2010 (deceptive.design, read 2026); Mathur et al. 2019                         | verified   | planned (fair-funnel) |
| ENG-57 | Download, star and usage counts come from the registry or GitHub API and carry a source and fetch time; hard-coded counts fail.                                                                                              | Brignull 2010 (deceptive.design, read 2026) (fake social proof)                         | verified   | planned (fair-funnel) |
| ENG-58 | Cancel or downgrade takes no more steps than sign-up or upgrade (Playwright step count).                                                                                                                                     | DSA Art. 25 and Recital 67; FTC 2022                                                    | verified   | planned (fair-funnel) |
| ENG-59 | At most one upgrade or sponsor modal per 7 days per visitor (hypothesis); a declined choice is not re-asked.                                                                                                                 | Brignull 2010 (deceptive.design, read 2026) (nagging); DSA Art. 25(3)(b)                | verified   | planned (fair-funnel) |
| ENG-60 | Decline copy contains no guilt language and uses the same verb pair as accept ("Accept" and "Reject"); deny-list test.                                                                                                       | Brignull 2010 (deceptive.design, read 2026) (confirmshaming, trick wording)             | verified   | planned (fair-funnel) |
| ENG-61 | Comparison tables use the same units and normalised fields for every row (e.g. KB, weekly downloads with date).                                                                                                              | Brignull 2010 (deceptive.design, read 2026) (comparison prevention)                     | verified   | planned (fair-funnel) |
| ENG-62 | Notifications are off by default, opt-in only, with an equal-weight decline; no random rewards, streaks or badges tied to visit frequency.                                                                                   | Eyal 2014 (unretrieved); Brignull 2010 (deceptive.design, read 2026) (addictive design) | secondary  | planned (fair-funnel) |
| ENG-63 | Saved comparisons and sponsor data are exportable and deletable in one interaction each.                                                                                                                                     | Eyal 2014 (investment); inference                                                       | hypothesis | planned (fair-funnel) |
| ENG-64 | No in-site credits or tokens; if introduced, the real currency amount is shown beside every price.                                                                                                                           | Brignull 2010 (deceptive.design, read 2026) (currency confusion)                        | verified   | planned (fair-funnel) |
| ENG-65 | Library defaults ship safe: overlays require a `dismissable` prop (type test fails without it), banners and checkboxes default to equal-weight dismiss and unchecked, and no upsell or sponsor component renders by default. | Brignull 2010 (deceptive.design, read 2026); Mathur et al. 2019; inference              | hypothesis | planned (fair-funnel) |
| ENG-66 | Release notes for any consent, pricing or cancellation change carry legal sign-off marked "Needs professional sign-off" (DSA and CPRA applicability unverified).                                                             | DSA Art. 25 2022; CPRA                                                                  | secondary  | review                |

### Guardrails: accessibility

| ID     | Rule (checkable)                                                                                                                                                          | Sources                                    | Evidence   | Check                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------- | ----------------------------- |
| ENG-67 | Every chart has an `aria-label` or `aria-labelledby` summary and an adjacent or toggleable data table; whether the summary is meaningful is reviewed.                     | Chartability 2022; Highcharts; Datawrapper | secondary  | planned (chart-a11y) + review |
| ENG-68 | Tooltips are keyboard-reachable, dismissible with Esc without moving focus, hoverable and persistent while hovered or focused.                                            | WCAG 2.2 (2023) 1.4.13, 2.1.1 (W3C 2023)   | verified   | planned (interaction-tests)   |
| ENG-69 | Focus is visible at 3:1 and never hidden by sticky headers or the tooltip.                                                                                                | WCAG 2.2 (2023) 2.4.11, 2.4.13             | verified   | planned (chart-a11y) + review |
| ENG-70 | Legend toggles are real buttons with `aria-pressed`, operable by Enter and Space, with announced state change.                                                            | WCAG 2.2 (2023) 2.1.1; inference           | hypothesis | planned (interaction-tests)   |
| ENG-71 | Resting-state series colors and marks meet 3:1 against the background; chart text meets 4.5:1 (1.4.3, not fetched in this research).                                      | WCAG 2.2 (2023) 1.4.11 (W3C 2023)          | verified   | planned (chart-a11y)          |
| ENG-72 | Color is never the only differentiator; patterns, direct labels or markers are present, and the palette passes a color-blind simulation.                                  | Laubheimer 2017; Datawrapper               | secondary  | planned (chart-a11y) + review |
| ENG-73 | The Chartability 14-test shortlist is run and logged before each release.                                                                                                 | Elavsky et al. 2022                        | verified   | review                        |
| ENG-74 | A count-up's DOM text (or `aria-label`) holds the final value from first render; the tween updates a visual layer only; tabular numerals or reserved width prevent shift. | inference; web.dev CLS (read 2026)         | hypothesis | auto                          |

### Guardrails: motion

| ID     | Rule (checkable)                                                                                                                                                                                                                                                               | Sources                                         | Evidence  | Check                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | --------- | ------------------------------------- |
| ENG-75 | Under `prefers-reduced-motion: reduce` every tween, count-up, chart transition and CSS animation renders the final state; JS animations subscribe to the `matchMedia` change event so toggling stops motion live. Parallax and large-object scaling are removed, not replaced. | MDN, web.dev (read 2026); WCAG 2.2 (2023) 2.3.3 | verified  | auto + review                         |
| ENG-76 | Durations come from tokens in a 100-500 ms band (100 feedback, 200-300 modal and standard, 400-500 hero chart enter; hypothesis); lint rejects literals outside the band; entering is slightly longer than exiting.                                                            | NN/g 2020; Material 3 tokens (Flutter mirror)   | verified  | auto + review                         |
| ENG-77 | Easing comes only from tokens (M3 standard; decelerate for enter, accelerate for exit); animations touch only `transform` and `opacity`.                                                                                                                                       | Material 3; Head 2016 (snippet); web.dev        | secondary | auto                                  |
| ENG-78 | No `infinite` animation, no autoplay over 5 s without a pause control, no blink or luminance oscillation above 3 Hz; count-ups run once and last at most 1-2 s (hypothesis).                                                                                                   | WCAG 2.2 (2023) 2.2.2, 2.3.1                    | verified  | auto                                  |
| ENG-79 | Animations never block input: a click mid-transition is handled or cancels it; every animation states its purpose (feedback, continuity, hierarchy) in the PR.                                                                                                                 | Apple HIG 2025; Head 2016                       | verified  | planned (motion-correctness) + review |

### Guardrails: performance

| ID     | Rule (checkable)                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Sources                                                               | Evidence | Check                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------- | ---------------------------- |
| ENG-80 | Field p75 meets LCP at or under 2.5 s, INP at or under 200 ms, CLS at or under 0.1 (Lighthouse CI as lab proxy only); stricter internal budget: LCP under 2.0 s on mid-tier mobile and package swap under 100 ms (hypothesis); input handlers finish within 50 ms; the hero chart is not the LCP element unless server-rendered; loading follows NN/g (no indicator under 1 s, spinner for single modules at 2-10 s, progress bar over 10 s, static skeletons matching final layout). | web.dev 2025; RAIL (Google, 2015, secondary); NN/g 2023; Nielsen 1993 | verified | planned (performance-budget) |

### What leading OSS design-system teams enforce

Read 2026-12 from each team's published guidance. Carbon's token table (70, 110, 150, 240, 400,
700 ms) conflicts with its own prose (micro-interactions 90–120 ms); the token table is taken as
the contract. Polaris motion pages redirected to an API index and are not cited. No team source
mandates axe in CI, so none is attributed here. Interlace's own scale lives in MOTION_PHILOSOPHY;
these rows say what a scale must guarantee, not its numbers.

| ID     | Rule (checkable)                                                                                                                                                        | Sources                                                                               | Evidence   | Check                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------- | ---------------------------- |
| ENG-81 | Interactive components (state or event handlers) have a Storybook `play()` test on their primary keyboard and pointer path; static components need only a render story. | Storybook docs (read 2026); scoping is Interlace's                                    | secondary  | planned (interaction-tests)  |
| ENG-82 | Enter transitions use an ease-out curve, exits an exit curve, and an exit is never longer than its enter.                                                               | Emil Kowalski (undated, read 2026); Atlassian 2026; Carbon 2026                       | verified   | auto                         |
| ENG-83 | Durations come from the token scale, never raw milliseconds in a component; routine UI motion stays at or under 300 ms.                                                 | Carbon 2026 (duration tokens); Atlassian 2026; Kowalski (read 2026)                   | verified   | auto                         |
| ENG-84 | Hover, press and toggle feedback, and anything a reader triggers many times a session, is at most 150 ms.                                                               | Atlassian 2026 (frequency rule); Carbon 2026 (fast tokens)                            | verified   | auto + review                |
| ENG-85 | Keyboard-initiated open, close, selection and navigation are not animated.                                                                                              | Kowalski (undated, read 2026)                                                         | secondary  | auto + review                |
| ENG-86 | Only `transform` and `opacity` animate; transitions on width, height, top, left, margin or padding fail lint.                                                           | Kowalski (read 2026); web.dev CLS (read 2026)                                         | verified   | auto                         |
| ENG-87 | CSS motion sits behind the reduced-motion clamp; JS motion reads `matchMedia('(prefers-reduced-motion: reduce)')` and reacts to its change event.                       | Primer (read 2026); Motion `useReducedMotion` docs (read 2026); WCAG 2.2 (2023) 2.3.3 | verified   | auto                         |
| ENG-88 | Under reduced motion the component reaches the same end state and content; the same `play()` assertions pass with motion off.                                           | Atlassian 2026 ("fully usable with all motion disabled")                              | verified   | auto + review                |
| ENG-89 | Looping or autoplaying motion stops within 5 s at a static end state, or offers pause.                                                                                  | Primer (read 2026); WCAG 2.2 (2023) 2.2.2                                             | verified   | auto                         |
| ENG-90 | Nothing flashes more than 3 times per second; no saturated red flash.                                                                                                   | Primer (read 2026); WCAG 2.2 (2023) 2.3.1                                             | verified   | review                       |
| ENG-91 | Animations are interruptible: toggling rapidly ends in the DOM state of the last action.                                                                                | Kowalski (read 2026)                                                                  | secondary  | auto + review                |
| ENG-92 | Every motion token is documented with purpose, duration, pausability and reduced-motion behavior.                                                                       | Primer (read 2026)                                                                    | secondary  | review                       |
| ENG-93 | Expressive motion (overshoot, bounce, large scale) is reserved for milestones and system messages, never tables, menus or form states.                                  | Carbon 2026 (productive vs expressive); Atlassian 2026                                | verified   | review                       |
| ENG-94 | Motion never carries information alone: any change shown by animation also changes text or an attribute.                                                                | Carbon 2026; Primer (read 2026)                                                       | verified   | planned (motion-correctness) |
| ENG-95 | Visual-regression screenshots are required only for components with visual variants.                                                                                    | Storybook docs (read 2026); Interlace scoping                                         | hypothesis | review                       |
