'use client';

import { useEffect, useRef, useState } from 'react';

import { frameLoop } from '../lib/frame.js';
import { motionDuration } from '../lib/motion-token.js';
import { useReducedMotion } from '../lib/use-reduced-motion.js';

/** The `enter` curve's shape as a function: a frame loop takes numbers, not a CSS curve. */
const settle = (p: number): number => 1 - (1 - p) ** 3;

/**
 * Animates a list of numbers toward `target`, one frame at a time.
 *
 * Charts tween their drawn geometry (y positions, bar heights), not the data,
 * so a rescaled axis glides too. The first render starts from `from` (the
 * baseline) and grows in; later targets start from wherever the last frame
 * stopped. When the list changes length, new entries start from `from`.
 *
 * Under `prefers-reduced-motion: reduce` it returns `target` unchanged on every
 * render: no frame loop at all, because the preflight CSS clamp cannot reach
 * one. The duration is the brand's `--duration-slow`, read from `ref`.
 */
export function useTween(
  target: readonly number[],
  from = 0,
  ref?: { readonly current: Element | null },
): readonly number[] {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<readonly number[]>(() =>
    reduced ? target : target.map(() => from),
  );
  const last = useRef(shown);
  const goal = useRef(target);
  goal.current = target;
  const key = target.join(',');

  useEffect(() => {
    const end = goal.current;
    if (reduced) {
      last.current = end;
      setShown(end);
      return;
    }
    const start = last.current;
    const ms = motionDuration(ref?.current ?? document.documentElement, 'slow');
    const t0 = performance.now();
    return frameLoop((now) => {
      // The first frame can be stamped before `t0`; below 0 the curve runs backwards.
      const e = settle(Math.min(1, Math.max(0, (now - t0) / ms)));
      const next = end.map((v, i) => {
        const a = start[i] ?? from;
        return a + (v - a) * e;
      });
      last.current = next;
      setShown(next);
      return e < 1;
    });
  }, [key, reduced, from, ref]);

  return reduced ? target : shown;
}
