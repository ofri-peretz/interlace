import { expect, test } from '@playwright/test';

/**
 * The determinism contract: every run emulates `prefers-reduced-motion:
 * reduce`. It is a context option (`contextOptions.reducedMotion`); under
 * `use` Playwright silently ignores it, which is how every run once animated.
 * This is the check that would have caught that.
 */
test('the browser context emulates prefers-reduced-motion: reduce', async ({ page }) => {
  await page.goto('/iframe.html?id=effects-staggerlist--default&viewMode=story');
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  expect(reduced).toBe(true);
});
