import { expect, test } from '@playwright/test';

import { MODES } from './matrix';
import { stage } from './stage';

/**
 * `stage` hands back a settled page, even when the story's motion starts late.
 *
 * StaggerList starts its fades from an IntersectionObserver callback, so on a
 * busy CI runner the first animation can begin well after the first frames.
 * The observer is held back here to make that late start certain instead of
 * rare; a stage that collects animations once sees none, returns, and lets
 * axe read the items at opacity 0 or mid-fade.
 */
test('stage waits for animations that start late', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = class extends Real {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super((entries, observer) => setTimeout(() => callback(entries, observer), 600), options);
      }
    };
  });
  const light = MODES.find((m) => m.name === 'light')!;
  await stage(page, 'effects-staggerlist--default', light);

  const settled = await page.evaluate(() => ({
    running: document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity && a.playState !== 'finished').length,
    opacity: [...document.querySelectorAll<HTMLElement>('[data-slot="stagger-list-item"]')].map(
      (item) => getComputedStyle(item).opacity,
    ),
  }));
  expect(settled.running).toBe(0);
  expect(settled.opacity).toEqual(['1', '1', '1', '1']);
});
