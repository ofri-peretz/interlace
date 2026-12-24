import { expect, test } from '@playwright/test';

import { MODES } from './matrix';
import { restage, stage } from './stage';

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
      .filter(
        (a) => a.effect?.getComputedTiming().endTime !== Infinity && a.playState !== 'finished',
      ).length,
    opacity: [...document.querySelectorAll<HTMLElement>('[data-slot="stagger-list-item"]')].map(
      (item) => getComputedStyle(item).opacity,
    ),
  }));
  expect(settled.running).toBe(0);
  expect(settled.opacity).toEqual(['1', '1', '1', '1']);
});

/**
 * The a11y matrix loads a story once and `restage`s it through the other
 * modes. If a mode did not take, its check would look at the previous one and
 * pass, so this reads back what each mode must leave on the page.
 */
test('restage puts a fresh story into every mode', async ({ page }) => {
  const modes = MODES.filter((m) => m.name !== 'light' && m.name !== 'dark');
  await stage(page, 'effects-staggerlist--default', MODES[0]!);

  for (const mode of [...modes, MODES[0]!]) {
    await page.evaluate(() =>
      document.querySelector('#storybook-root > *')!.setAttribute('data-stale', ''),
    );
    await restage(page, 'effects-staggerlist--default', mode);
    const got = await page.evaluate(() => {
      const html = document.documentElement;
      return {
        width: window.innerWidth,
        dark: html.classList.contains('dark'),
        dir: html.getAttribute('dir'),
        size: html.getAttribute('data-text-size'),
        contrast: html.getAttribute('data-contrast'),
        stale: document.querySelectorAll('#storybook-root [data-stale]').length,
      };
    });
    const size = mode.globals.interlaceTextSize;
    expect(got, mode.name).toEqual({
      width: mode.viewport.width,
      dark: mode.globals.theme === 'dark',
      dir: mode.globals.interlaceDir === 'rtl' ? 'rtl' : null,
      size: size && size !== 'base' ? size : null,
      contrast: mode.globals.interlaceContrast === 'more' ? 'more' : null,
      stale: 0,
    });
  }
});
