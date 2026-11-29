import type { Page } from '@playwright/test';

/** Wait until the page is settled: nothing loading, fonts ready. */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
}
