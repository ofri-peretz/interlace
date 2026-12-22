import * as React from 'react';

import { cn } from '../lib/cn.js';

/**
 * HeroStrand — the thread at page scale: one strand-a ribbon drawn
 * across a hero section, optionally crossed by the strand-b counter.
 * Completes the four scales of "One thread, every scale" (micro:
 * DecodeText, component: InterlaceWeave, page: TimelineMap, section:
 * THIS). BRAND_PHILOSOPHY §2: drawn, never faded.
 *
 * ### Motion — the draw verb, zero client JS
 *
 * A SERVER component on purpose. The draw is the `strand-draw` CSS
 * keyframe (structure/motion.css, `--animate-strand-draw`): it runs on load with
 * no hydration cost, and because the driver is CSS, the preflight
 * `prefers-reduced-motion` clamp reaches it — reduced-motion users see
 * the strand instantly drawn (the honest end state), never animating.
 * Without JS or animation support the strand simply stays invisible;
 * it is decorative (`aria-hidden`) and never carries meaning alone.
 *
 * ### Dash math (the production-weave lessons, interlace#56/#726)
 *
 * `pathLength={100}` normalizes every path so one keyframe
 * (offset 100 → 0) draws any geometry. NO `vector-effect:
 * non-scaling-stroke` — Chromium computes dashes in screen space under
 * it and discards pathLength, which is exactly the bug that shipped in
 * the first weave. Strokes therefore scale with the viewBox under
 * `preserveAspectRatio="none"`, so the svg is exactly as tall as its
 * viewBox (`h-24`, 96px): vertical scale 1, and a 2px strand is 2px.
 *
 * ### Placement: under the words, never through them
 *
 * The strand rests on the section's bottom edge. Give the section at least
 * `pb-24` and the band is clear of the copy at every width.
 */

export interface HeroStrandProps
  // aria-hidden omitted at the TYPE level too (review, blog#181): the
  // strand is always-decorative. Measured honestly: TS checks JSX
  // aria-* attributes leniently (verified — `<HeroStrand aria-hidden>`
  // still compiles), so this strips autocomplete and rejects
  // object-literal construction; the runtime guard below is the layer
  // that actually enforces the contract, and the test pins it.
  extends Omit<React.ComponentPropsWithoutRef<'svg'>, 'children' | 'aria-hidden'> {
  /** Stable selector for E2E tests; consumer provides — no default (R5). */
  'data-testid': string;
  /**
   * Draw the strand-b counter-crossing too — the weave at section
   * scale. The counter starts 200ms behind the lead strand.
   * @default false
   */
  counter?: boolean;
}

export function HeroStrand({
  'data-testid': testId,
  counter = false,
  className,
  ...rest
}: HeroStrandProps) {
  // aria-hidden sits AFTER the rest spread on purpose: the strand is
  // always-decorative — full stop — so a consumer's aria-hidden={false}
  // must not win (review). The test contract pins this.
  return (
    <svg
      viewBox="0 0 1200 96"
      preserveAspectRatio="none"
      data-slot="hero-strand"
      data-testid={testId}
      className={cn('pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full', className)}
      {...rest}
      aria-hidden="true"
    >
      <path
        data-slot="hero-strand-lead"
        d="M -20 64 C 200 8, 420 118, 640 56 S 1060 -2, 1220 44"
        pathLength={100}
        className="animate-strand-draw fill-none stroke-strand-a stroke-2 [stroke-dasharray:100] [stroke-dashoffset:100]"
      />
      {counter && (
        <path
          data-slot="hero-strand-counter"
          d="M -20 28 C 240 84, 480 8, 720 52 S 1080 92, 1220 12"
          pathLength={100}
          className="animate-strand-draw fill-none stroke-strand-b stroke-1 opacity-60 [animation-delay:200ms] [stroke-dasharray:100] [stroke-dashoffset:100]"
        />
      )}
    </svg>
  );
}
