'use client';

/**
 * @interlace/ui — media-query
 *
 * `matchMedia` read and subscribed safely: `false` on the server and in any
 * runtime without it, and a hook that reads during the first client render
 * (see `useReducedMotion` for why that frame matters).
 */

import { useCallback, useSyncExternalStore } from 'react';

const hasMatchMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/**
 * Whether `query` matches now. `false` where `matchMedia` does not exist.
 *
 * @example
 * ```ts
 * if (matchesMedia('(pointer: coarse)')) showTouchHint();
 * ```
 */
export function matchesMedia(query: string): boolean {
  return hasMatchMedia() ? window.matchMedia(query).matches : false;
}

/**
 * Calls `fn` with the new value each time `query` flips. Returns an unsubscribe.
 *
 * @example
 * ```ts
 * useEffect(() => onMediaChange('(prefers-color-scheme: dark)', setDark), []);
 * ```
 */
export function onMediaChange(query: string, fn: (matches: boolean) => void): () => void {
  if (!hasMatchMedia()) return () => {};
  const mql = window.matchMedia(query);
  const handler = (e: MediaQueryListEvent) => fn(e.matches);
  mql.addEventListener?.('change', handler);
  return () => mql.removeEventListener?.('change', handler);
}

/**
 * Whether `query` matches, re-rendering when it flips. The server snapshot is
 * `serverValue` (default `false`), since the server cannot know.
 *
 * @example
 * ```tsx
 * const wide = useMediaQuery('(min-width: 48rem)');
 * ```
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback((fn: () => void) => onMediaChange(query, fn), [query]);
  const get = useCallback(() => matchesMedia(query), [query]);
  return useSyncExternalStore(subscribe, get, () => serverValue);
}
