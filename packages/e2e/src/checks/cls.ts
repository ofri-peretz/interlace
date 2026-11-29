import { finding } from '../model.js';
import { settle } from '../settle.js';
import type { Check } from './types.js';

/** Installed before the page's first script: sums layout shifts that were not caused by input. */
export function watchLayoutShift() {
  const w = window as unknown as { __cls: number };
  w.__cls = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
      if (!e.hadRecentInput) w.__cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
}

/** The layout does not shift under the reader once the page is ready. The init script is installed by the caller. */
export const cls: Check = async ({ page, entry, condition, config }) => {
  await settle(page);
  await page.waitForTimeout(300);
  const total = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
  return total >= config.clsLimit
    ? [finding('cls', entry.name, condition?.name, `layout shift ${total.toFixed(4)}, limit ${config.clsLimit}`)]
    : [];
};
