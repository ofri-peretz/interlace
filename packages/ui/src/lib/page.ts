/**
 * @interlace/ui — page
 *
 * The page and the device it runs on: visibility, connectivity, input and
 * platform hints, haptics. Each reads safely on the server.
 */

/**
 * Whether the page is hidden (another tab, minimised, screen off).
 *
 * @example
 * ```ts
 * if (isPageHidden()) return; // don't animate what nobody sees
 * ```
 */
export function isPageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

/**
 * Calls `fn(hidden)` each time the page is hidden or shown. Returns an unsubscribe.
 *
 * @example
 * ```ts
 * useEffect(() => onPageVisibility((hidden) => (hidden ? pause() : resume())), []);
 * ```
 */
export function onPageVisibility(fn: (hidden: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => fn(isPageHidden());
  document.addEventListener('visibilitychange', handler);
  return () => document.removeEventListener('visibilitychange', handler);
}

/**
 * Whether the browser reports a network connection. `true` on the server.
 *
 * @example
 * ```ts
 * if (!isOnline()) setStatus('offline');
 * ```
 */
export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * Whether the device has a touch screen (`navigator.maxTouchPoints > 0`).
 *
 * @example
 * ```ts
 * const hint = hasTouch() ? 'Tap' : 'Click';
 * ```
 */
export function hasTouch(): boolean {
  return typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
}

/**
 * The user-agent string, or `''` on the server. For platform hints only, never
 * for feature detection.
 *
 * @example
 * ```ts
 * const ios = /iPhone|iPad/.test(userAgent());
 * ```
 */
export function userAgent(): string {
  return typeof navigator === 'undefined' ? '' : navigator.userAgent ?? '';
}

/**
 * Whether this is an Apple platform, for showing `⌘` rather than `Ctrl`.
 *
 * @example
 * ```ts
 * const mod = isApplePlatform() ? '⌘' : 'Ctrl';
 * ```
 */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform ?? '');
}

/**
 * Vibrates where the device supports it; a no-op elsewhere. Returns whether it did.
 *
 * @example
 * ```ts
 * vibrate([20, 40, 20]);
 * ```
 */
export function vibrate(pattern: number | number[]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}
