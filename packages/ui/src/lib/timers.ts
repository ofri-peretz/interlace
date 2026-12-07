'use client';

/**
 * @interlace/ui — timers
 *
 * `setTimeout` and `setInterval` that hand back their own cancel, plus the one
 * hook every "Copied!"-style flag needs: a timeout that is cleared on unmount, so
 * a component never sets state after it is gone.
 *
 * An `every` that steps visible motion must check `useReducedMotion`
 * (prefers-reduced-motion) itself; no stylesheet reset reaches it.
 */

import { useEffect, useMemo, useRef } from 'react';

/**
 * Runs `fn` once after `ms`. Returns a cancel.
 *
 * @example
 * ```ts
 * useEffect(() => after(300, () => setOpen(false)), []);
 * ```
 */
export function after(ms: number, fn: () => void): () => void {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
}

/**
 * Runs `fn` every `ms`. Returns a cancel.
 *
 * @example
 * ```ts
 * useEffect(() => every(1000, tick), []);
 * ```
 */
export function every(ms: number, fn: () => void): () => void {
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
}

/** What {@link useTimeout} returns: one pending timeout at a time. */
export interface Timeout {
  /** Replaces any pending timeout with `fn` after `ms`. */
  set(fn: () => void, ms: number): void;
  /** Cancels the pending timeout, if any. */
  clear(): void;
}

/**
 * One timeout slot owned by the component: `set` replaces the pending one,
 * and unmount clears it.
 *
 * @example
 * ```tsx
 * const reset = useTimeout();
 * const onCopy = () => { setCopied(true); reset.set(() => setCopied(false), 1500); };
 * ```
 */
export function useTimeout(): Timeout {
  const cancel = useRef<(() => void) | null>(null);
  const timeout = useMemo<Timeout>(
    () => ({
      set(fn, ms) {
        cancel.current?.();
        cancel.current = after(ms, () => {
          cancel.current = null;
          fn();
        });
      },
      clear() {
        cancel.current?.();
        cancel.current = null;
      },
    }),
    [],
  );
  useEffect(() => () => timeout.clear(), [timeout]);
  return timeout;
}
