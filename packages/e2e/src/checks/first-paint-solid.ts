import { finding } from '../model.js';
import type { Check } from './types.js';

/** Installed before the page's first script: records the selector's state on the first frame after DOMContentLoaded. */
export function watchFirstPaint(selector: string) {
  const w = window as unknown as { __first: unknown };
  document.addEventListener('DOMContentLoaded', () => {
    requestAnimationFrame(() => {
      const el = document.querySelector(selector);
      w.__first = el
        ? {
            running: el.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().progress !== 1).length,
            opacity: getComputedStyle(el).opacity,
          }
        : { missing: true };
    });
  });
}

/** The largest content is painted at full strength on the first frame: not faded in, not animating. */
export const firstPaintSolid =
  (selector: string): Check =>
  async ({ page, entry, condition }) => {
    const deadline = Date.now() + 5000;
    let seen: { running?: number; opacity?: string; missing?: boolean } | undefined;
    while (!seen && Date.now() < deadline) {
      seen = await page.evaluate(() => (window as unknown as { __first?: typeof seen }).__first);
      if (!seen) await page.waitForTimeout(50);
    }
    if (!seen) return [finding('first-paint-solid', entry.name, condition?.name, 'the first frame was never recorded')];
    if (seen.missing) return [finding('first-paint-solid', entry.name, condition?.name, `nothing matches ${selector}`)];
    return seen.opacity !== '1' || seen.running
      ? [finding('first-paint-solid', entry.name, condition?.name, `${selector} had opacity ${seen.opacity} and ${seen.running} running animation(s) on the first frame`)]
      : [];
  };
