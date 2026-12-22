# Color & Theming Philosophy

A focused sub-philosophy of [UX_PHILOSOPHY.md](./UX_PHILOSOPHY.md),
paired with [TYPOGRAPHY_PHILOSOPHY.md](./TYPOGRAPHY_PHILOSOPHY.md) —
together they define the page's visual contract. Color is the surface
that, when wrong, telegraphs amateurism faster than any other; when
right, it's the brand recognition signal before the logo loads.

This document binds: what semantic tokens mean, how dark mode is
designed (not derived), the brand-accent rules, the contrast floor,
and the patterns that are explicitly forbidden.

---

## The core rule

> **Color is meaning. Never decoration.** Every color choice maps to
> a semantic role; every semantic role maps to a token; every token
> has a defined contrast budget. If you can't name what a color is
> for, it doesn't ship.

Three corollaries:

1. **Never use color alone to signal state.** Red text without an
   icon is invisible to ~8% of male readers (color blindness).
2. **Tokens, not hex codes.** The hex value can change once, the role
   stays the same.
3. **Dark mode is designed, not derived.** Inverting the palette is
   the wrong call ~80% of the time. Each surface is a separate design.

---

## The three token layers

Before the table: a token name in this DS tells you which layer you're
standing on. There are three, and they are not interchangeable.

| Layer | Spelling | Where | What it is |
| --- | --- | --- | --- |
| **Brand** | `--interlace-*` | `packages/ui/styles/brand/interlace.css`, `@layer interlace.brand` | The concrete hex values. **The only layer a theme overrides.** |
| **Semantics** | `--primary`, `--muted`, `--success`, … | same file, `@layer interlace.semantics` | shadcn-bare aliases, each `var(--interlace-*)`. Re-bound on every brand-override selector so subtree theming repaints. |
| **Utilities** | `bg-primary`, `text-success`, … | `@theme inline` in the same file | What component code writes. Never a hex, never an `--interlace-*` read. |

`fd-*` is **not** a fourth layer of ours — it is the *fumadocs bridge*,
and it runs the other direction. `packages/ui/styles/page/fumadocs.css` maps
shadcn-bare names onto whatever fumadocs exposes
(`--background: var(--color-fd-background)`) so fumadocs chrome and DS
components agree in a fumadocs app. Consumer app code reaches for
`bg-background`, not `bg-fd-background`. See
[`packages/ui/FUMADOCS_BRIDGE.md`](../../packages/ui/FUMADOCS_BRIDGE.md).

Two orthogonal axes select which brand values are live:

- **scheme** — `light` | `dark`, via `.dark` / `[data-scheme='dark']`
- **theme** — `interlace` | `harbor` | …, via `[data-theme='<name>']`
  (`packages/ui/styles/brand/*.css`)

They do not share a selector. `[data-theme='dark']` reads as "the theme
named dark", which is not a registered theme — use `.dark` or
`[data-scheme='dark']` for the scheme.
`packages/ui/src/lib/theme-tokens.ts` (`THEME_TOKENS`) enumerates every
token a theme must define, and `__tests__/theme-contract-lock.test.ts`
fails a theme that omits one — a missing token silently inherits the
previous theme's value and ships a two-brand page.

---

## The semantic token table

The full set, as shipped in `brand/interlace.css`. New tokens get
added there and here, not invented per-component. Values below are the
brand layer (`--interlace-*`); write them as the utility
(`--interlace-card` → `bg-card`).

### Surface tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--interlace-background` | `#ffffff` | `#0a0a0a` | Page surface |
| `--interlace-foreground` | `#0d0b09` (warm near-black) | `#f0ede9` | Primary text |
| `--interlace-muted` | `#faf7f4` | `#171412` | Secondary surface (code blocks, skeleton, hover) |
| `--interlace-muted-foreground` | `#4d453c` (8.06:1) | `#c9c3bb` (9.6:1) | De-emphasized text (timestamps, captions) |
| `--interlace-card` | `#ffffff` | `#171412` | Card surface (one layer above page) |
| `--interlace-card-foreground` | `#0d0b09` | `#f0ede9` | Text on cards |
| `--interlace-border` | `#eae7e2` | `#252019` | Decorative separators **only** (1.2:1 — exempt from SC 1.4.11) |
| `--interlace-input` | `#8f857a` (3.62:1) | `#6b635a` (3.35:1) | Form-control boundary. **Deliberately forked from `--border`** — it identifies the control, so SC 1.4.11 demands ≥3:1 |
| `--interlace-ring` | `var(--interlace-primary)` | `var(--interlace-primary)` | Focus ring |

### Brand tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--interlace-primary` | `#7d350c` (burnt orange, 8.80:1) | `#fbb99a` (light burnt orange, 11.79:1) | Primary action, brand accent, focus ring |
| `--interlace-primary-hover` | `#6b2b09` | `#fcc9b0` | Hover weight |
| `--interlace-primary-active` | `#4d2009` | `#fdd6c2` | Active weight |
| `--interlace-primary-foreground` | `#ffffff` | `#0a0a0a` | Text on primary |
| `--interlace-primary-subtle` | `#fef4ed` | `#3d1a08` | Tinted primary background |
| `--interlace-accent` | `#fef4ed` (warm tint) | `#3d1a08` | Subtle accent, hover backgrounds |
| `--interlace-accent-foreground` | `#73300d` | `#fcc9b0` | Text on accent |
| `--interlace-secondary` | `#f5f3f0` | `#201c17` | Secondary surface |
| `--interlace-secondary-foreground` | `#1f1a15` | `#f0ede9` | Text on secondary |

### Status tokens

Every status token is AAA (≥7:1) **in both directions** — as text on
the page surface, and as `-foreground` on its own filled chip. That is
why several sit darker than the obvious Tailwind pick; the inline
comments in `brand/interlace.css` record each bump.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--interlace-success` | `#065f46` (emerald-800, 7.3:1) | `#34d399` (emerald-400, 8.5:1) | Pass, complete, available |
| `--interlace-warning` | `#78350f` (amber-900, 8.5:1) | `#f59e0b` (amber-500, 7.7:1) | Caveat, deprecated, needs attention |
| `--interlace-caution` | `#7c2d12` (orange-900, 9.0:1) | `#fdba74` (orange-300, 10.9:1) | The rung between warning and destructive (5-tone scorecard ladders) |
| `--interlace-destructive` | `#991b1b` (red-800, 8.0:1) | `#fca5a5` (red-300, 9:1) | Error, delete, security alert |
| `--interlace-info` | `#1e40af` (blue-800, 8.5:1) | `#93c5fd` (blue-300, 8.7:1) | Note, neutral aside, link |

Each ships a paired `-foreground`. Yellow can't clear 7:1 on white at
its brand-bright value, so `--interlace-warning` is the *text* token —
for a yellow-background treatment pair a decorative `bg-amber-500`
with `text-warning`, and the contrast is warning-on-amber.

Status tokens are **never decorative**. A red `border-destructive` on a
card means "this is destructive," not "let's add color." If a surface
needs visual variety, it uses `bg-accent` or `bg-muted`, not status
colors.

---

## Brand accent rules

Burnt orange is our accent. That doesn't mean every surface is orange — it
means orange is the signal that *this is the action* or *this is us*.

- **Primary CTAs** — orange background, white text. One per page.
- **Active state in navigation** — orange text on default surface.
- **Focus ring** — orange, 2px, 2px offset.
- **Brand chrome** — logo, badges, highlight strokes.
- **Active filter chip** — orange background with white text.

Where orange is **forbidden**:

- Body text (use `text-foreground`)
- Most borders (use `border-border`)
- Backgrounds of large surfaces (use `bg-background` or `bg-muted`)
- Status indicators (use the status tokens, not orange)

The test: if you covered the orange with masking tape, would the page
still be readable? It must be, or the orange is doing the heavy lifting
that contrast and structure should be doing.

---

## Dark mode contract

Dark mode is a **separate designed surface**. Not "same site, dimmed."

### Rules

- **Backgrounds get progressively lighter as they layer up.**
  - `background` (page) is the darkest layer
  - `card` is one step lighter
  - Modal/popover surfaces another step lighter still
  - The reverse is *wrong* on dark mode (light mode has darker layers
    above lighter; dark mode has lighter layers above darker)
- **Text contrast caps below pure white.** Body text uses `text-zinc-100`
  or `text-zinc-200`, never `text-white`, except for headings.
  Pure white on near-black ghosts on OLED.
- **Status colors shift from saturated → desaturated.** Light-mode
  red-700 becomes dark-mode red-400 — same hue, lighter and less
  saturated. The surface around it is dark; saturated red would
  vibrate.
- **Shadows become glows.** A `shadow-lg` on a card in light mode
  becomes a soft `shadow-primary/10` glow on dark mode. Black
  shadows on dark surfaces are invisible.
- **Borders desaturate.** `border` is more visible against dark
  surfaces; reduce opacity to compensate.
- **Images get a subtle treatment** — slight `filter: brightness(0.95)`
  on photos prevents them from punching holes in the dark surface.
- **Brand accent gets brighter.** The deep burnt orange in light becomes
  a light orange tint in dark. Same brand, calibrated for the surface.

### Toggle contract

- **Default to system preference.** `prefers-color-scheme` first,
  user override second.
- **No flash of wrong theme.** Theme set before first paint via a
  blocking inline script, not after hydration.
- **Stored override is per-domain, not per-page.** Reader chose dark
  on `/`, every page is dark.
- **Toggle is reachable.** Keyboard accessible, in a predictable
  location (top-right of the chrome), with `aria-pressed`.

---

## Contrast budgets

Every text/background combination has a measured contrast ratio.

| Surface | Floor | Target |
| --- | --- | --- |
| Body text | 4.5:1 (WCAG AA) | 7:1 (AAA) |
| Large text (≥ 18px or ≥ 14px bold) | 3:1 (AA) | 4.5:1 (AAA) |
| UI text (button labels, form labels) | 4.5:1 | 4.5:1 |
| De-emphasized text (`muted-foreground`) | 4.5:1 | 4.5:1 |
| Disabled text | 3:1 (AA Large only) | 3:1 |
| Borders separating interactive elements | 3:1 against adjacent surface | 3:1 |
| Focus ring | 3:1 against background AND adjacent border | 3:1 |
| Status icon strokes | 3:1 | 3:1 |
| Decorative imagery | no floor | no floor |

CI enforces the floor on every token combination via an automated
contrast audit (see "Enforcement" below).

---

## The "color alone" rule

A11y AAA: information conveyed by color is duplicated in another
channel. Concretely:

- **Status badges** carry an icon AND a label AND a color.
  ✓ `<Badge variant="success"><Check /> Passed</Badge>`
  ✗ `<Badge variant="success">Passed</Badge>` (color-only)
  ✗ `<Badge variant="success"><Check /></Badge>` (icon-only)
- **Form errors** show an icon AND a label AND red border.
- **Required fields** show an asterisk OR explicit "(required)"
  text, never just red label color.
- **Links inside body text** carry a color difference AND an
  underline (or non-removable `text-decoration`).
- **Active navigation state** carries a color shift AND a weight
  shift (regular → semibold) AND ideally a structural cue (left
  border, background fill).

---

## Token aliases & arbitrary values

Tailwind v4 `@theme` block exposes the tokens. **Do not** invent
arbitrary `bg-[#7d350c]` values — they fragment the palette. Allowed
only for:

- Truly one-off decorative gradients (e.g. cosmic background beams)
- Brand-asset rendering (logo SVGs)
- OG image generation (build-time, not runtime)

Even then: the value is committed to the file as a constant, not
inlined in JSX.

---

## Theming primitives

Three patterns for how a component picks its colors:

### 1. Semantic-token (default)

```tsx
<div className="bg-card text-card-foreground border border-border" />
```

Component picks tokens for its semantic role. Both light and dark
mode are correct without per-mode classes. Use this everywhere
possible.

### 2. Mode-divergent (when designed differently per mode)

```tsx
<div className="bg-card dark:bg-zinc-900/50 dark:backdrop-blur-md" />
```

When dark mode genuinely needs a different treatment (e.g.
glassmorphism only in dark, drop-shadow only in light). Justify in a
comment.

### 3. CSS-var-driven (when value is dynamic per-instance)

```tsx
<div className="bg-[var(--card-tint)]" style={{ '--card-tint': tint }} />
```

For genuinely runtime-dynamic colors (e.g. tag-color from data).
The CSS-var-via-style is acceptable per `feedback_no_inline_styles`'s
exception clause for runtime values.

---

## Forbidden patterns

Hard bans.

- **`bg-white` / `bg-black` directly.** Always tokens.
- **Pure CSS named colors** (`red`, `blue`, `green`, etc.) — they're
  inconsistent across browsers and pre-token-era.
- **Random hex codes in JSX.** Tokens or arbitrary-with-justification
  only.
- **Light-text-on-light-bg / dark-on-dark.** Caught by CI contrast
  check.
- **Color-only status signals.** Caught by manual review.
- **`opacity` to dim text or status.** Use a token. The one exception
  is a disabled control, which every primitive dims with `opacity-50`
  (CTA_PHILOSOPHY.md): it is exempt from the contrast minimums.
- **More than 7 hues on one page.** Brand orange, foundation grays,
  and the status ladder. Anything else is decoration.
- **Status colors used non-semantically.** Red border for "this is
  cool" is wrong. Red is destructive, not aesthetic.
- **Gradients as primary surface.** Gradients are accents (cosmic
  background, hero chrome), not page backgrounds.
- **Rainbow gradients across `text` / `bg-clip-text` for branding.**
  Dates fast, fails contrast on most stops.

---

## Implementation in this codebase

The single source of truth is `packages/ui/styles/brand/interlace.css`
— not an app's `global.css`. A consumer gets the whole contract with
one import:

```css
@import "tailwindcss";
@import "@interlace/ui/styles/index.css";
```

Inside that file, the three layers of the table above:

```css
/* 1. Brand — the hex values. The ONLY layer a theme overrides. */
@layer interlace.brand {
  :root {
    --interlace-primary: #7d350c;
    --interlace-background: #ffffff;
    --interlace-success: #065f46;
    --interlace-destructive: #991b1b;
    /* … */
  }

  .dark,
  [data-scheme='dark'] {
    --interlace-primary: #fbb99a;
    --interlace-background: #0a0a0a;
    --interlace-success: #34d399;
    --interlace-destructive: #fca5a5;
    /* … */
  }
}

/* 2. Semantics — shadcn-bare aliases. Re-bound on EVERY selector that
 *    can carry a brand override, or a `<div class="dark">` subtree
 *    keeps the root's frozen value and nothing repaints. */
@layer interlace.semantics {
  :root,
  .dark,
  [data-scheme='dark'],
  [data-theme] {
    --primary: var(--interlace-primary);
    --background: var(--interlace-background);
    --success: var(--interlace-success);
    --destructive: var(--interlace-destructive);
    /* … */
  }
}

/* 3. Utilities — what component code writes: bg-primary, text-success. */
@theme inline {
  --color-primary: var(--primary);
  --color-success: var(--success);
  /* … */
}
```

Forking the brand is a re-declaration of layer 1 after the import — see
"Consumer override pattern" in
[`packages/ui/DESIGN_SYSTEM_LAYERS.md`](../../packages/ui/DESIGN_SYSTEM_LAYERS.md).
A whole alternate theme is a data file that touches only
`--interlace-*`: `packages/ui/styles/brand/harbor.css` is the worked
example.

---

## Enforcement

CI gates that prevent drift:

- **Contrast audit.** Every token pair (foreground × background)
  computed for both modes, fails the build below the floor.
- **Color-only-state lint.** A custom ESLint rule (in our own
  `eslint-plugin-react-a11y`) flags status-colored elements without
  text or icon siblings.
- **Raw colours.** No lint rule covers this yet: review rejects hex codes in
  JSX outside the allowed-list (the gradient/brand exceptions).
- **Token diff in PR.** Any change to `@theme` is shown as its own
  visual diff in PR (rendered swatches in a comment).
- **Every token resolves** (`npm run check:tokens`). A custom property
  that nothing defines resolves to nothing, silently: `var(--x)` falls
  to the initial value and `p-(--x)` drops the padding. Every reference
  without a fallback in `packages/ui/src` must name a property
  `packages/ui` defines. Every brand-tier `--interlace-*` state token a
  component reads (`-hover`, `-active`, `-subtle`) is mapped in
  `semantics.css` and registered as a `--color-*`, the two-tier model
  Radix, Primer, Polaris and Material share: components read the
  semantic name, themes swap the value behind it.

---

## How this gets used

When designing or reviewing a colored surface, ask:

1. **Token**: which semantic token does this map to? (If you're
   reaching for a hex, stop.)
2. **Mode**: does this surface have a designed treatment in both
   light and dark, or is it derived?
3. **Contrast**: have you measured the foreground × background ratio
   against the budget?
4. **Color-alone**: is the meaning duplicated in icon, label, or
   structure?
5. **Brand restraint**: if you covered the brand orange, would the
   page still be navigable?
6. **Status discipline**: are status colors used only for status?

If any answer is no, the surface is not yet shippable.

---

## Living document

When a new color need arises that this document didn't anticipate,
**edit this document first** (the token table, the contrast budget,
or the forbidden list), then ship the change. Drift here is the
fastest path to "this looks like a different site than that one."
