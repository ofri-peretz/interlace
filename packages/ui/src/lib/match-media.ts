/**
 * @interlace/ui — match-media
 *
 * `matchesMedia` without 'use client', so server modules (lib/scroll) get the
 * function and not a client reference. The hooks stay in media-query.
 */

export const hasMatchMedia = () =>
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

