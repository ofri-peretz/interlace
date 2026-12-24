/**
 * Wait, in the page, until nothing finite is still moving. Passed to
 * `page.evaluate`, so it is serialised: keep it free of imports and closures.
 * Shared by the visual stage and the axe test-runner, so both judge the
 * settled story.
 */
export async function settle(): Promise<void> {
  await document.fonts.ready;
  // Two frames: one for layout effects, one for whatever they scheduled.
  const frames = () =>
    new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  await frames();
  // Then every finite animation and transition to its end, so axe and the
  // camera see the settled state, not a fade at 40% opacity. Looping
  // animations never finish; they are left to `animations: 'disabled'`.
  //
  // One look is not enough: a component may start its motion late (an
  // IntersectionObserver callback, a timer) and stagger it, so animations
  // appear after the first collection. Look again until two frames in a row
  // show nothing left to wait for, within one overall budget.
  const finite = () =>
    document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
  // A paused animation never finishes either. Storybook pauses every one for the test-runner once
  // play returns, so waiting for them spent the whole budget, twice, on each story that has one.
  const moving = (a: Animation) => a.playState !== 'finished' && a.playState !== 'paused';
  const deadline = performance.now() + 3000;
  let quiet = 0;
  while (quiet < 2 && performance.now() < deadline) {
    const pending = finite().filter(moving);
    if (pending.length === 0) {
      quiet++;
      await frames();
      continue;
    }
    quiet = 0;
    await Promise.race([
      Promise.all(pending.map((a) => a.finished.catch(() => undefined))),
      new Promise((r) => setTimeout(r, Math.max(0, deadline - performance.now()))),
    ]);
  }
  await frames();
}
