import { finding } from '../model.js';
import type { Check } from './types.js';

/**
 * Nothing paints over the sticky header while the page scrolls. A header that scrolls away is not
 * covered; a dialog and the header's own menu are allowed to be over it.
 */
export const headerOnTop: Check = async ({ page, entry, config }) => {
  const width = page.viewportSize()?.width ?? 0;
  const over = await page.evaluate(async (selector) => {
    const header = document.querySelector(selector);
    if (!header) return ['no header'];
    const out = new Set<string>();
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const end = document.documentElement.scrollHeight - innerHeight;
    for (let y = 0; y <= end + 120; y += 120) {
      window.scrollTo(0, Math.min(y, end));
      await frame();
      const r = header.getBoundingClientRect();
      if (r.bottom <= 0) continue;
      for (const fx of [0.03, 0.25, 0.5, 0.75, 0.97])
        for (const fy of [0.25, 0.5, 0.75]) {
          const el = document.elementFromPoint(r.left + r.width * fx, Math.max(0, r.top) + r.height * fy);
          if (el && !header.contains(el) && !el.closest('[data-slot="topbar-menu"], [role="dialog"]'))
            out.add(
              `${el.tagName.toLowerCase()}[data-slot=${el.closest('[data-slot]')?.getAttribute('data-slot')}] at scroll ${Math.min(y, end)}`,
            );
        }
    }
    return [...out].slice(0, 5);
  }, config.selectors.header);
  return over.length
    ? [finding('header-on-top', entry.name, String(width), `painted over the header: ${over.join('; ')}`)]
    : [];
};
