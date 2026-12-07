/**
 * @interlace/ui — observe
 *
 * Intersection and resize observation as plain functions that return their own
 * disconnect. Each is a no-op where the observer does not exist (the server,
 * old engines, test runners without a shim), so callers never guard.
 *
 * ponytail: one observer per call, not one shared per options key. Callers
 * observe one element each and the browser already batches callbacks; a shared
 * observer would dispatch by `entry.target`, which every test double here omits.
 * Share per key if a page ever mounts hundreds of observed elements.
 */

/**
 * Whether this runtime has `IntersectionObserver`. For components whose
 * fallback without one is "show it now" rather than "never animate".
 *
 * @example
 * ```ts
 * if (!canObserveIntersection()) { reveal(); return; }
 * ```
 */
export function canObserveIntersection(): boolean {
  return typeof IntersectionObserver !== 'undefined';
}

/**
 * Calls `fn` with each intersection entry for `el`. Returns a disconnect.
 *
 * @example
 * ```ts
 * useEffect(() => observeIntersection(el, (e) => (e.isIntersecting ? play() : pause())), [el]);
 * ```
 */
export function observeIntersection(
  el: Element | null | undefined,
  fn: (entry: IntersectionObserverEntry) => void,
  options?: IntersectionObserverInit,
): () => void {
  if (!el || !canObserveIntersection()) return () => {};
  const io = new IntersectionObserver((entries) => entries.forEach(fn), options);
  io.observe(el);
  return () => io.disconnect();
}

/**
 * Calls `fn` once, the first time any of `els` intersects, then disconnects.
 * Returns a cancel.
 *
 * @example
 * ```ts
 * useEffect(() => onceInView(el, () => el.animate(frames, timing), { threshold: 0.75 }), [el]);
 * ```
 */
export function onceInView(
  els: Element | readonly Element[] | null | undefined,
  fn: () => void,
  options?: IntersectionObserverInit,
): () => void {
  const list = (Array.isArray(els) ? els : els ? [els] : []) as Element[];
  if (!list.length || !canObserveIntersection()) return () => {};
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    fn();
  }, options);
  list.forEach((el) => io.observe(el));
  return () => io.disconnect();
}

/**
 * Calls `fn` with each resize entry for `el` (and once on observe, as the
 * browser does). Returns a disconnect.
 *
 * @example
 * ```ts
 * useEffect(() => observeResize(el, (e) => setWidth(e.contentRect.width)), [el]);
 * ```
 */
export function observeResize(
  el: Element | null | undefined,
  fn: (entry: ResizeObserverEntry) => void,
  options?: ResizeObserverOptions,
): () => void {
  if (!el || typeof ResizeObserver === 'undefined') return () => {};
  const ro = new ResizeObserver((entries) => entries.forEach(fn));
  ro.observe(el, options);
  return () => ro.disconnect();
}
