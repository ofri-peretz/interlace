/**
 * @interlace/ui — frame
 *
 * The animation-frame scheduler every component builds on. Plain functions that
 * return their own cancel, so an effect's cleanup is one call, and a no-op on the
 * server or in a runtime without `requestAnimationFrame`.
 *
 * No stylesheet reset reaches a frame loop: a loop that animates must check
 * `useReducedMotion` (prefers-reduced-motion) itself and settle on its end state.
 */

const hasFrames = () => typeof requestAnimationFrame === 'function';

/**
 * Runs `fn` once on the next animation frame. Returns a cancel.
 *
 * @example
 * ```ts
 * useEffect(() => nextFrame(() => el.classList.add('in')), []);
 * ```
 */
export function nextFrame(fn: FrameRequestCallback): () => void {
  if (!hasFrames()) return () => {};
  const id = requestAnimationFrame(fn);
  return () => cancelAnimationFrame(id);
}

/**
 * Calls `fn` on every animation frame until `fn` returns `false` or the returned
 * stop is called. `fn` receives the frame timestamp.
 *
 * @example
 * ```ts
 * useEffect(() => frameLoop((t) => { draw(t); return t - start < 600; }), []);
 * ```
 */
export function frameLoop(fn: (time: number) => boolean | void): () => void {
  if (!hasFrames()) return () => {};
  let id: number;
  const tick = (time: number) => {
    if (fn(time) === false) return;
    id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}
