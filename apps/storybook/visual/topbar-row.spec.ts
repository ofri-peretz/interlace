import { expect, test } from '@playwright/test';

/**
 * A typical phone bar (the mark, one action, the account control and the Menu button) keeps
 * every control on the mark's row from 360px up, with targets of at least 44px. At 320px, where
 * they cannot all fit, the controls wrap under the mark. At every width nothing covers the mark and
 * the page never scrolls sideways.
 *
 * Needs the built Storybook, like the rest of this folder: `npm run build-storybook`, then
 * `npx playwright test --project=a11y topbar-row`.
 */
const STORIES = ['blocks-topbar--phone-row-signed-out', 'blocks-topbar--phone-row-signed-in'];

for (const width of [320, 360, 375, 390]) {
  for (const id of STORIES) {
    test(`${id} at ${width}px: ${width < 360 ? 'wraps clear of the mark' : 'one row'}, 44px targets`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/iframe.html?id=${id}&viewMode=story`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="topbar"]');
      await page.waitForFunction(() => document.body.classList.contains('sb-show-main'));
      // An app that wants 44px targets sets them itself (the kit's `sm` button is 32px, 40px in
      // `data-density="comfortable"`). Give the controls that floor, as WhyLikeDIs does, so the
      // row is judged at the height a phone really gets.
      await page.addStyleTag({
        content:
          '[data-slot="topbar"] button, [data-slot="topbar"] a:not([data-slot="wordmark"]) { min-height: 44px; }',
      });

      const m = await page.evaluate(() => {
        const bar = document.querySelector('[data-slot="topbar"]') as HTMLElement;
        const mark = bar.querySelector('[data-slot="wordmark"]') as HTMLElement;
        const rect = (el: Element) => {
          const r = el.getBoundingClientRect();
          return {
            top: r.top,
            bottom: r.bottom,
            left: r.left,
            right: r.right,
            h: r.height,
            w: r.width,
          };
        };
        const controls = [
          ...bar.querySelectorAll<HTMLElement>(
            'button:not([aria-hidden]), a[href]:not([aria-hidden]):not([data-slot="wordmark"])',
          ),
        ]
          .filter(
            (el) =>
              el.closest('[aria-hidden="true"]') === null && el.getBoundingClientRect().width > 0,
          )
          .map((el) => ({
            name: el.textContent?.trim() || el.getAttribute('aria-label'),
            ...rect(el),
          }));
        return {
          mark: rect(mark),
          markName: mark.textContent,
          controls,
          bar: rect(bar),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

      expect(m.controls.length).toBeGreaterThanOrEqual(3);
      for (const c of m.controls) {
        // On the mark's row: the control's middle is inside the mark's vertical span.
        const mid = (c.top + c.bottom) / 2;
        if (width >= 360) {
          expect(mid, `${c.name} is on the mark's row`).toBeGreaterThanOrEqual(m.mark.top);
          expect(mid, `${c.name} is on the mark's row`).toBeLessThanOrEqual(m.mark.bottom);
        }
        const clear = c.left >= m.mark.right || c.top >= m.mark.bottom;
        expect(clear, `${c.name} does not cover the mark`).toBe(true);
        expect(c.h, `${c.name} is 44px tall or more`).toBeGreaterThanOrEqual(44);
        expect(c.right, `${c.name} is inside the screen`).toBeLessThanOrEqual(width);
      }
      expect(m.overflow).toBeLessThanOrEqual(0);
      // The mark is whole: its name is its full text, and nothing clips it.
      expect(m.markName).toContain('Interlace');
      expect(m.mark.w).toBeGreaterThan(40);
    });
  }
}
