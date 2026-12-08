"use client";

/**
 * @interlace/ui — Collapsible
 *
 * A single open/close disclosure surface. Wraps Base UI's `Collapsible.Root`,
 * `Collapsible.Trigger`, `Collapsible.Panel` so consumers get the controlled /
 * uncontrolled state machine, ARIA wiring (`aria-controls`, `aria-expanded`,
 * `id`), keyboard semantics (Enter / Space on the trigger), and Base UI's
 * built-in panel sizing — for free. Reduced-motion is honoured globally via
 * `page/preflight.css` (every animation collapses to 0.01ms when
 * `prefers-reduced-motion: reduce`), so this file owns no motion timing.
 *
 * ## Anatomy
 *
 *   Collapsible (Base.Root, data-min-viewport)
 *     ├─ CollapsibleTrigger (Base.Trigger — button surface)
 *     └─ CollapsiblePanel   (Base.Panel — grid-rows-animated container)
 *         └─ collapsible-panel-inner (min-h-0 clip)
 *
 * ## MIN_VIEWPORT — 320
 *
 * A disclosure is one of the smallest interactive surfaces a page can offer:
 * a single trigger + a single content region. It works down to the 320 CSS-px
 * iPhone SE viewport — the trigger inherits focus-visible / target-size
 * affordances from `page/preflight.css`, and the panel is width-constrained by its
 * parent, never the viewport. Below 320, preflight's dev-mode outline warns.
 *
 * | Rule | Concept                          | Where in this file                                                  |
 * | ---- | -------------------------------- | ------------------------------------------------------------------- |
 * | R4   | Extends Base UI part props       | Each part: `React.ComponentProps<typeof BaseCollapsible.X>`         |
 * | R6   | data-slot on every part          | data-slot="collapsible" / "collapsible-trigger" / "collapsible-panel" |
 * | R7   | className merged + ...rest       | `cn(BASE, className)` + `{...props}` on every part                  |
 * | R10  | Composition seam                 | Base UI parts are renderable / slot-friendly out of the box         |
 * | R13  | Ecosystem first                  | Base UI Collapsible — no bespoke disclosure state machine           |
 * | R14  | Declares min viewport            | `data-min-viewport={String(MIN_VIEWPORT)}` + exported const         |
 * | R18  | Tailwind only                    | Zero inline `style`; classes only                                   |
 * | R19  | Tokens only                      | `text-ui font-medium` from foundation tokens (no raw px / colors)   |
 * | R20  | AA contrast                      | Trigger inherits foreground; focus ring from preflight              |
 * | R25  | Client component                 | Base UI Collapsible is a client surface → `'use client'` required   |
 * | R26  | A11y from Base UI                | aria-expanded / aria-controls / Enter+Space owned by Base UI        |
 *
 * API parity: Radix / shadcn `Collapsible` (Root + Trigger + Content) — we
 * keep the same three-part shape, renaming `Content` → `Panel` to match Base
 * UI's vocabulary. Consumers wanting Radix-style naming can re-alias on import.
 */

import * as React from "react";
import { Collapsible as BaseCollapsible } from "@base-ui/react/collapsible";

import { cn } from "../lib/cn.js";

/**
 * Minimum viable viewport (CSS px) for this primitive. Below it, the
 * preflight contract draws a dev-mode outline; in prod the component still
 * renders. Exported so consumers / tests can read it.
 */
export const MIN_VIEWPORT = 320 as const;

// ─────────────────────────────────────────────────────────────────
// Collapsible (Base.Root) — owns the open/closed state machine.
// ─────────────────────────────────────────────────────────────────
const Collapsible = React.forwardRef<
  React.ElementRef<typeof BaseCollapsible.Root>,
  React.ComponentProps<typeof BaseCollapsible.Root>
>(function Collapsible({ className, ...props }, ref) {
  return (
    <BaseCollapsible.Root
      ref={ref}
      data-slot="collapsible"
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn(className)}
      {...props}
    />
  );
});
Collapsible.displayName = "Collapsible";

// ─────────────────────────────────────────────────────────────────
// CollapsibleTrigger (Base.Trigger) — the button surface.
// Inherits focus-visible ring + target-size floor from page/preflight.css.
// ─────────────────────────────────────────────────────────────────
const CollapsibleTrigger = React.forwardRef<
  React.ElementRef<typeof BaseCollapsible.Trigger>,
  React.ComponentProps<typeof BaseCollapsible.Trigger>
>(function CollapsibleTrigger({ className, ...props }, ref) {
  return (
    <BaseCollapsible.Trigger
      ref={ref}
      data-slot="collapsible-trigger"
      className={cn(
        "text-ui rounded-sm font-medium focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50",
        // The trigger is often a bare row of text: a ring 2px clear of it
        // marks focus without touching the words.
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
      {...props}
    />
  );
});
CollapsibleTrigger.displayName = "CollapsibleTrigger";

// ─────────────────────────────────────────────────────────────────
// CollapsiblePanel (Base.Panel) — grid-rows-animated content region (ENG-86).
// The panel is a one-row grid whose track runs 0fr→1fr; the inner node
// (min-h-0, overflow-hidden) shrinks with it. No height transition, so Base
// UI's measured `--collapsible-panel-height` goes unused. Base UI still waits
// for this transition before unmounting on close.
// ─────────────────────────────────────────────────────────────────
const CollapsiblePanel = React.forwardRef<
  React.ElementRef<typeof BaseCollapsible.Panel>,
  React.ComponentProps<typeof BaseCollapsible.Panel>
>(function CollapsiblePanel({ className, children, ...props }, ref) {
  return (
    <BaseCollapsible.Panel
      ref={ref}
      data-slot="collapsible-panel"
      className={cn(
        "grid grid-rows-[1fr] transition-[grid-template-rows] duration-(--duration-medium) ease-move data-[ending-style]:grid-rows-[0fr] data-[starting-style]:grid-rows-[0fr]",
        className,
      )}
      {...props}
    >
      <div
        data-slot="collapsible-panel-inner"
        className="min-h-0 overflow-hidden"
      >
        {children}
      </div>
    </BaseCollapsible.Panel>
  );
});
CollapsiblePanel.displayName = "CollapsiblePanel";

export { Collapsible, CollapsibleTrigger, CollapsiblePanel };
