# Motion & Animation Philosophy

> Sibling: [ENGAGEMENT_PHILOSOPHY.md](./ENGAGEMENT_PHILOSOPHY.md) adds the funnel, delight and dark-pattern rules (ENG-1..95) on top of these.

A focused sub-philosophy of [UX_PHILOSOPHY.md](./UX_PHILOSOPHY.md), expanding
Principle #6 ("Ease of use is performance") and Principle #1 ("Adoption is
friction subtraction"). Motion is the part of the UI that, when wrong, hurts
both at once: it harms perceived performance (CLS, INP) _and_ increases the
friction between a reader
and what they came for.

This document binds motion decisions. It exists because every
component author is tempted to add motion, and the cost of getting it
wrong is hidden until it's measured. We've already shipped one
preventable CLS regression on `/articles` from motion choices alone.
Once is data; twice is policy failure.

---

## The core rule

> **Motion is earned, not assumed. Default to none. The CLS budget is
> zero. `prefers-reduced-motion` is a hard contract.**

Motion is earned when it serves comprehension — telling the reader
_what just changed_ and _where it went_. Motion is not earned when
it serves decoration, signals effort, or asks the reader to wait for
an animation to complete before they can act.

Three tests, in order:

1. **Does this motion communicate a change of state?** If no, it's
   decoration. Cut it.
2. **Does removing it reduce comprehension?** Try the page with
   `prefers-reduced-motion: reduce`. If nothing is harder to
   understand, the motion was decoration even if it looked like it
   wasn't.
3. **Does it preserve the layout?** If the motion changes the
   position of anything _other than the element being animated_, the
   CLS budget is already blown. Redesign.

---

## When motion is earned

The short list of cases where motion is doing real work.

- **State transitions that would otherwise be invisible.** A modal
  opening, a sheet sliding in, an accordion expanding — the motion
  tells the reader the new content came from a specific origin.
- **Focus and hover feedback.** A `transition: opacity 150ms` on
  hover communicates interactivity. A `:focus-visible` ring fading
  in tells keyboard users where they are.
- **Loading / skeleton breathing.** A single pulse on a skeleton
  signals "this is intentionally placeholder, content is coming."
  See Loading & Skeleton Philosophy.
- **Drag, dismiss, swipe gestures.** Direct manipulation needs
  motion because the reader's gesture _is_ the animation.
- **Page-transition continuity** (view-transitions). When two routes
  share an element (a thumbnail that becomes a hero), continuity
  motion explains the relationship.

That's the list. Everything else needs justification.

---

## When motion is forbidden

The hard bans. Not "discouraged" — forbidden, enforced in review.

- **Anything that animates layout dimensions to/from `auto`.**
  `height: 0 → auto`, `width: 0 → auto`, animated padding/margin
  on containers that hold other content. The browser must measure
  to animate, the measure causes reflow, the reflow shows up as CLS.
  Use `grid-template-rows: 0fr → 1fr`, `transform: scaleY()`, or
  `<details>` instead.
- **Per-item stagger on list mount.** N items × stagger delay =
  N separate layout commits, each counted toward CLS. Animate the
  _container_ once, not each child. If a stagger is genuinely needed
  for hierarchy, the stagger total budget is ≤ 150ms across all
  items, never per-item-delay × N.
- **`AnimatePresence mode="popLayout"` on paginated content.**
  popLayout is for _reordering_. Paginating _replaces_. Key the grid
  by page and crossfade instead.
- **Parallax tied to body scroll.** Causes scroll jank, breaks on
  reduced-motion, and the effect is invisible on touch devices that
  scroll at variable speed.
- **Auto-advancing carousels.** Reader loses control; reading time
  varies; ignored under reduced-motion.
- **Long-form entry animations on first paint.** A 600ms fade-in on
  the hero blocks comprehension for the duration. First paint
  belongs to content, not theatre. Max 200ms on entry, or no
  entry animation at all.
  - _Exception — the brand draw gesture._ A `stroke-dashoffset` draw
    on `aria-hidden` decoration (BRAND_PHILOSOPHY's draw verb —
    HeroStrand's ribbon) occludes nothing: content is fully painted
    at frame 0 and the ceiling's rationale does not reach it.
    Max 600ms on a draw gesture, and the exception is exactly as wide
    as the evidence — a keyframe qualifies if it animates
    `stroke-dashoffset` and nothing else, or (the clip-reveal
    mechanism, for a chart whose dash patterns ARE series identity
    and cannot take the dashoffset trick) if it animates `transform`
    and nothing else while its utility only ever lands on a
    `<clipPath>` child: that transform moves a clip edge, never
    content. A chart revealed left→right is the draw verb applied to
    data — time enters in reading order, and the scale, axis, readout
    and data table are painted at frame 0, so no accessible surface
    waits on the sweep. Any other keyframe touching opacity
    or transform is an entry animation and keeps the 200ms ceiling.
    Under `prefers-reduced-motion` a draw completes instantly (the
    drawn end state) rather than vanishing — removing the motion must
    never remove the ink.
- **JS-driven scroll-position animations.** `scrollTo({ behavior:
'smooth' })` is fine for anchor jumps; per-frame scroll-position
  manipulation is not.
- **Motion that responds to mouse position globally.** "Glow follows
  cursor" is a CPU/GPU drain, breaks on touch, and is decoration.

---

## The CLS=0 budget

A simple rule that resolves most motion disputes:

> **The Cumulative Layout Shift caused by motion, per page, is zero.
> Treat any non-zero CLS attributable to motion as a regression.**

How to make zero achievable:

- **Animate `transform` and `opacity` only.** These are GPU-composited
  and never trigger layout. Anything else (top/left/width/height/
  margin/padding) does.
- **Reserve space before animating in.** If a banner slides down,
  the space it occupies is already allocated, with the banner at
  `transform: translateY(-100%)` initially. Then `translateY(0)`.
  No layout shift, because the layout never changed.
- **Use `will-change: transform, opacity`** sparingly on long-lived
  animated elements. Avoid on entry animations — promotes a layer
  unnecessarily.
- **For collapsible containers, use the grid-row trick:**

  ```css
  .collapsible {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 200ms ease;
  }
  .collapsible[data-open] {
    grid-template-rows: 1fr;
  }
  .collapsible > * {
    overflow: hidden;
  }
  ```

  No measured `auto`, no reflow, no CLS.

---

## `prefers-reduced-motion`

A hard contract, not a nice-to-have. Roughly 30% of users on macOS
have reduce-motion enabled by default for accessibility. Many more
toggle it situationally (vestibular sensitivity, low-power mode,
focus). Motion that ignores the preference is broken.

**Rule:**

> **Under `prefers-reduced-motion: reduce`, all motion is reduced to
> a single zero-duration cut, or removed entirely. The reader sees
> the destination state, never the journey.**

Mechanics:

- **CSS:** use the `motion-safe:` Tailwind prefix (or
  `@media (prefers-reduced-motion: no-preference)` blocks) so that
  motion is opt-in by media query, not opt-out.

  ```html
  <div class="motion-safe:animate-fade-in-up" />
  ```

- **JS (motion-react, etc.):** read the user preference and disable
  motion at the source. Wrapping with `<MotionConfig reducedMotion="user">`
  in motion-react is the canonical pattern.
- **Functional state must still happen.** Reduced motion means the
  modal still opens, the sheet still appears, the accordion still
  expands — they just appear instantly instead of animating.
- **Never test only with no-preference.** Every PR that adds motion
  must be reviewed with reduced-motion enabled.

---

## Allowed primitives

The toolchain. Adding a new motion library is a philosophy edit, not
an install.

- **CSS keyframes & transitions.** Default tool. Fastest, smallest,
  works without JS, respects `prefers-reduced-motion` natively.
- **Tailwind `animate-*` utilities.** Build on CSS keyframes,
  enforce token consistency. Always paired with `motion-safe:`.
- **View Transitions API.** For cross-route continuity. Native,
  declarative, GPU-composited.
- **`motion/react` (Framer Motion).** Escape hatch for _interactive_
  motion — drag, gesture, layout, springs that respond to user
  input. Not for entry animations.

**Forbidden** (do not add): GSAP, anime.js, lottie-web (use Rive or
GIF/video for genuinely hand-authored animation), per-frame
`requestAnimationFrame` loops outside of canvas surfaces.

---

## Duration & easing budget

**The durations below are budget bands; the tokens in this table ship.**
`packages/ui/styles/structure/motion.css` declares:

Every token states whether a reader can pause what it drives and what it does under
`prefers-reduced-motion: reduce` (ENG-92; `check:engagement` rule AE fails on a declared token
without both cells).

| Token                    | Value                                       | Use                                                     | Pausable                                            | Reduced motion                                        |
| ------------------------ | ------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| `--duration-fast`        | 100ms                                       | Hover, focus and press feedback                         | Not needed: ends in 100ms                           | Clamped to 0.01ms by the preflight wildcard           |
| `--duration-base`        | 150ms                                       | Small state changes; overlay enter                      | Not needed: ends in 150ms                           | Clamped to 0.01ms by the preflight wildcard           |
| `--duration-medium`      | 250ms                                       | Sheets, larger surfaces                                 | Not needed: ends in 250ms                           | Clamped to 0.01ms by the preflight wildcard           |
| `--duration-slow`        | 400ms                                       | Continuity between views                                | Not needed: ends in 400ms                           | Clamped to 0.01ms by the preflight wildcard           |
| `--duration-ambient`     | 6000ms                                      | One loop of a background drift (GridField, ThreadLines) | Pauses off screen; decorative and `aria-hidden`     | Never started: cells hold a still glow, threads rest  |
| `--duration-trail`       | 1600ms                                      | Decoration after in-band feedback (Reactions floats)    | Not needed: one pass, `aria-hidden`, ends under 5 s | Never started: nothing floats, the tally still counts |
| `--ease-enter`           | `cubic-bezier(0.16, 1, 0.3, 1)`             | Anything appearing (utility `ease-enter`)               | Follows the duration it shapes                      | Follows the duration it shapes                        |
| `--ease-exit`            | `cubic-bezier(0.5, 0, 0.75, 0)`             | Anything leaving (utility `ease-exit`)                  | Follows the duration it shapes                      | Follows the duration it shapes                        |
| `--ease-move`            | `cubic-bezier(0.65, 0, 0.35, 1)`            | Moving between two resting places (utility `ease-move`) | Follows the duration it shapes                      | Follows the duration it shapes                        |
| `--animate-strand-draw`  | `strand-draw 600ms ease-out forwards`       | The draw verb: a strand drawn, never faded              | Not needed: one pass, ends in 600ms                 | Completes in 0.01ms: the strand rests fully drawn     |
| `--animate-weave-reveal` | `weave-reveal 600ms ease-out`               | Draw verb for dashed series (TimeSeries clip reveal)    | Not needed: one pass, ends in 600ms                 | `animation: none`: rests fully revealed               |
| `--animate-strand-loop`  | `strand-loop 1.6s ease-in-out 2.5 forwards` | Draw verb as loading (ThreadMark `drawing`)             | Not needed: stops after 4 s, under WCAG 2.2.2's 5 s | `animation: none`: the pair rests fully woven         |

Write a duration as `duration-(--duration-fast)` and an easing as `ease-enter`, so a brand can retune
the whole system on `:root`. Keyframe animations in `structure/motion.css` still carry a literal in
their `--animate-*` shorthand, checked against the bands below. Other durations are
budget bands, not CSS custom properties: write them as a Tailwind `duration-*` literal that lands in a band.

| Band      | Duration  | Use for                                                                                                                                                                                                |
| --------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| instant   | 0ms       | Reduced-motion fallback                                                                                                                                                                                |
| fast      | 100ms     | Hover/focus feedback, small state                                                                                                                                                                      |
| base      | 150-200ms | Default for visible UI state transitions (`--animate-accordion-*` is 0.2s)                                                                                                                             |
| medium    | 250-300ms | Sheets, modals, accordions                                                                                                                                                                             |
| slow      | 400-500ms | Hero / continuity / cross-route transitions                                                                                                                                                            |
| forbidden | > 600ms   | Almost never. Requires justification in code comment. Ambient decorative loops (GradientMesh's 20-30s drift, SheenText's 6s pass) are the carve-out: they are infinite background motion, never entry. |

| Easing       | What ships             | Use for                                                        |
| ------------ | ---------------------- | -------------------------------------------------------------- |
| `linear`     | `linear`               | Loading shimmer, the Scroller loop                             |
| `ease-enter` | `--ease-enter`         | Entry / appear, press release, overlay open                    |
| `ease-exit`  | `--ease-exit`          | Exit / dismiss, overlay close                                  |
| `ease-move`  | `--ease-move`          | Movement that returns                                          |
| `ease-out`   | the CSS keyword        | What the `--animate-*` keyframes in `structure/motion.css` use |
| spring       | `motion/react` springs | Direct-manipulation only                                       |

A new token is a `structure/motion.css` change plus a row in the table above:
`motion-contract-lock` fails when the styles declare a token this document does not name.

### How the budget is held

`packages/ui/__tests__/motion-contract-lock.test.ts` reads the ceiling
out of this document — the "Max 200ms on entry" sentence above is the
number the test enforces — and recomputes every duration and delay from
`structure/motion.css` and `page/fumadocs.css`. Ambient loops (`infinite`) are exempt from
the ceiling, and pay for it by having to appear in the reduced-motion
class list.

The three entry classes in `page/fumadocs.css` shipped at 0.5s, 0.5s + 0.3s and
0.4s + 0.2s until 2026-08-10 — up to 800ms of invisible hero — which is
what the lock exists to stop recurring. Do not cite them as precedent.

---

## Stagger rules

When motion _must_ be staggered (hierarchical reveal, e.g. a tag
panel opening), the budget is tight.

- **Total stagger window ≤ 150ms across all items.** Not per-item.
  N items, total budget 150ms, per-item delay is `150 / N`.
- **Container animates first; children inherit.** The container's
  entry is the primary motion. Children's stagger is a secondary
  cue, not the main event.
- **Items are positionally stable before animation begins.** All
  items occupy their final position; only `transform` and `opacity`
  animate. Layout is committed before any child appears.
- **Reduced-motion: no stagger.** All children visible at the same
  instant.

---

## Implementation patterns

### Entry animation on a list

**Wrong** (current `/articles` regression):

```tsx
{
  items.map((item, i) => (
    <Card
      style={{ animationDelay: `${i * 50}ms` }}
      className="animate-fade-in-up"
    />
  ));
}
```

Causes N layout commits, fails CLS budget.

**Right:**

```tsx
<div className="motion-safe:animate-fade-in-up">
  {items.map((item) => (
    <Card key={item.id} />
  ))}
</div>
```

One animation, on the container. Cards are positionally stable from
first paint.

### Collapsible panel

**Wrong:**

```tsx
<motion.div animate={{ height: open ? "auto" : 0 }} />
```

Measured layout, CLS regression.

**Right:**

```tsx
<div
  data-open={open || undefined}
  className="grid grid-rows-[0fr] data-[open]:grid-rows-[1fr] motion-safe:transition-[grid-template-rows] duration-200"
>
  <div className="overflow-hidden">{children}</div>
</div>
```

### Page transition between paginated views

**Wrong:**

```tsx
<AnimatePresence mode="popLayout">{paginated.map(...)}</AnimatePresence>
```

popLayout assumes reordering. Pagination replaces.

**Right:**

```tsx
<div key={currentPage} className="motion-safe:animate-fade-in">
  {paginated.map(...)}
</div>
```

Crossfade keyed by page. Container animates; grid is positionally
stable.

---

## How this gets used

When adding or reviewing motion, ask:

1. **Earned**: which of the "earned" cases does this match? If none,
   delete the motion.
2. **CLS**: does this animate only `transform` / `opacity`? Does it
   reserve space before animating in? Does the page CLS stay at 0?
3. **Reduced motion**: with `prefers-reduced-motion: reduce`, does
   the destination state still appear immediately? Does the page
   remain functional?
4. **Duration / easing**: does the number land in a band from the
   budget table, or invent its own?
5. **Stagger**: if staggered, is the total budget ≤ 150ms? Are
   children positionally stable from first paint?
6. **Primitive**: is this CSS / Tailwind / view-transitions, or did
   it reach for motion-react when it didn't need to?

If any answer is no, the motion is not yet shippable.

---

## Living document

The motion bans are the part of UX_PHILOSOPHY.md that gets tested
most directly by web vitals. When a new motion need arises that this
document didn't anticipate, **edit this document first**, then ship
the motion. Drift here shows up in CLS dashboards within hours.
