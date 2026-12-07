/**
 * @interlace/ui — events
 *
 * `addEventListener` that returns its own removal, so an effect's cleanup is the
 * return value and the remove can never be passed different options than the add.
 */

/**
 * Adds `handler` for `type` on `target`. Returns the matching remove. A missing
 * target (a ref not yet attached, the server) is a no-op.
 *
 * @example
 * ```ts
 * useEffect(() => listen(window, 'keydown', onKey), [onKey]);
 * useEffect(() => listen(el, 'touchmove', onMove, { passive: false }), [el]);
 * ```
 */
export function listen<K extends keyof WindowEventMap>(
  target: Window | null | undefined,
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean,
): () => void;
export function listen<K extends keyof DocumentEventMap>(
  target: Document | null | undefined,
  type: K,
  handler: (event: DocumentEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean,
): () => void;
export function listen<K extends keyof HTMLElementEventMap>(
  target: HTMLElement | null | undefined,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean,
): () => void;
export function listen(
  target: EventTarget | null | undefined,
  type: string,
  handler: (event: Event) => void,
  options?: AddEventListenerOptions | boolean,
): () => void;
export function listen(
  target: EventTarget | null | undefined,
  type: string,
  handler: (event: Event) => void,
  options?: AddEventListenerOptions | boolean,
): () => void {
  if (!target) return () => {};
  target.addEventListener(type, handler, options);
  return () => target.removeEventListener(type, handler, options);
}
