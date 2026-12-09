'use client';

import * as React from 'react';
import { cn } from '../lib/cn.js';
import { onceInView } from '../lib/observe.js';
import { nextFrame } from '../lib/frame.js';
import { useReducedMotion } from '../lib/use-reduced-motion.js';

/**
 * DecodeText — micro-labels resolve from glyph noise into their text.
 *
 * ## RFC (R3)
 *
 * The label-scale member of the Interlace signature kit (border →
 * InterlaceWeave, data → TimelineMap). A terminal-decode on monospace
 * micro-labels is native to a lint/security brand — the aesthetic of
 * tooling output, not borrowed flair. Travel signal (R2): HIGH — card
 * category chips, cover hooks, section eyebrows, stat labels.
 *
 * ## Honesty contract
 *
 * Static markup ALWAYS carries the final text — crawlers, reader mode,
 * and JS-off visitors never see noise (the same SSR-honesty rule as
 * CountUp). The decode runs client-side only, once, when triggered;
 * `prefers-reduced-motion` skips it entirely.
 *
 * ## API parity (R17)
 *
 * `trigger` is an enum (R8: more than two plausible values) mirroring
 * common in-view/interaction reveal APIs: `"visible"`
 * (IntersectionObserver, once — the grid-entrance feel) or `"hover"`
 * (self pointer-enter, re-armable). Duration is capped short (600ms) —
 * a label, not a scene.
 *
 * Motion driver is rAF, so the gate is `useReducedMotion` (the CSS clamp
 * in page/preflight.css cannot reach JS-driven motion).
 */
export interface DecodeTextProps
  extends Omit<React.ComponentPropsWithoutRef<'span'>, 'children'> {
  /** Stable selector for E2E tests; consumer provides — no default (R5). */
  'data-testid': string;
  /** The final text. Plain string only — the decode is per-character. */
  children: string;
  /**
   * What starts the decode.
   * @default "visible"
   */
  trigger?: 'visible' | 'hover';
}

const GLYPHS = '!<>-_\\/[]{}=+*^?#01';
const DURATION_MS = 600;

export function DecodeText({
  'data-testid': testId,
  children,
  trigger = 'visible',
  className,
  ...rest
}: DecodeTextProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const layerRef = React.useRef<HTMLSpanElement>(null);
  const playing = React.useRef(false);
  const reduceMotion = useReducedMotion();

  // Re-arm when the text changes: React updates the DOM text itself, but
  // without this a post-decode `children` change would leave `playing`
  // latched and a later hover-trigger play() dead. (For `visible` the
  // observer has already disconnected, so old text never re-decodes.)
  React.useEffect(() => {
    playing.current = false;
  }, [children]);

  const play = React.useCallback(() => {
    const el = layerRef.current;
    if (!el || playing.current || reduceMotion) return;
    playing.current = true;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / DURATION_MS, 1);
      const resolved = Math.floor(t * children.length);
      let out = children.slice(0, resolved);
      for (let i = resolved; i < children.length; i++) {
        out +=
          children[i] === ' '
            ? ' '
            : GLYPHS[(i * 7 + Math.floor(now / 50)) % GLYPHS.length];
      }
      el.textContent = out;
      if (t < 1) {
        nextFrame(step);
      } else {
        el.textContent = children;
        if (trigger === 'hover') playing.current = false;
      }
    };
    nextFrame(step);
  }, [children, trigger, reduceMotion]);

  React.useEffect(() => {
    if (trigger !== 'visible' || !ref.current) return;
    return onceInView(ref.current, play, { threshold: 0.5 });
  }, [trigger, play]);

  return (
    <span
      ref={ref}
      data-slot="decode-text"
      data-testid={testId}
      onMouseEnter={trigger === 'hover' ? play : undefined}
      className={cn('inline-grid', className)}
      {...rest}
    >
      {/* Always the FINAL text: what crawlers, JS-off visitors and screen
          readers keep. The decode rewrites only the aria-hidden layer, and
          an invisible copy reserves the final width (ENG-74). */}
      <span className="sr-only">{children}</span>
      <span aria-hidden className="invisible col-start-1 row-start-1">
        {children}
      </span>
      <span
        ref={layerRef}
        aria-hidden
        data-slot="decode-text-glyphs"
        className="col-start-1 row-start-1"
      >
        {children}
      </span>
    </span>
  );
}
