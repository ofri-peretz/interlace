import { expect, test, type Page } from '@playwright/test';

/**
 * Small marks sit where they point: the calendar's day mark clears the number, the tab bar's
 * badge hugs the icon's top corner without covering its middle, and a timeline dot is level with
 * its date. A spacing sweep once moved all three by 4 to 6px and no check noticed.
 *
 * Needs the built Storybook: `npm run build-storybook`, then
 * `npx playwright test --project=a11y marks-on-target`.
 */
async function open(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('sb-show-main'));
  await page.evaluate(() => document.fonts.ready);
}

for (const width of [390, 1280]) {
  for (const id of ['primitives-calendar--default', 'primitives-calendar--right-to-left']) {
    test(`${id} at ${width}px: the day mark clears the number`, async ({ page }) => {
      await open(page, id, width);
      await page.waitForSelector('[data-slot="calendar-day-mark"]');
      const days = await page.evaluate(() =>
        [...document.querySelectorAll('[data-slot="calendar-day-mark"]')].map((mark) => {
          const day = mark.parentElement as HTMLElement;
          const text = document.createRange();
          text.selectNodeContents(day.firstChild as Node);
          const m = mark.getBoundingClientRect();
          return {
            name: day.getAttribute('data-date'),
            gap: m.top - text.getBoundingClientRect().bottom,
            inset: day.getBoundingClientRect().bottom - m.bottom,
          };
        }),
      );
      expect(days.length).toBeGreaterThan(0);
      for (const d of days) {
        expect(d.gap, `${d.name}: the mark is under the number`).toBeGreaterThanOrEqual(0);
        expect(d.inset, `${d.name}: the mark is inside the day`).toBeGreaterThanOrEqual(2);
      }
    });
  }
}

for (const id of ['blocks-tabbar--default', 'blocks-tabbar--right-to-left']) {
  test(`${id}: badges hug the icon's top corner`, async ({ page }) => {
    await open(page, id, 390);
    await page.waitForSelector('[data-slot="tab-bar-badge"]');
    const badges = await page.evaluate(() =>
      [...document.querySelectorAll('[data-slot="tab-bar-badge"]')].map((badge) => {
        const icon = (badge.parentElement as HTMLElement).querySelector('svg') as SVGElement;
        const bar = badge.closest('[data-slot="tab-bar"]') as HTMLElement;
        const b = badge.getBoundingClientRect();
        const i = icon.getBoundingClientRect();
        const rtl = getComputedStyle(badge).direction === 'rtl';
        return {
          text: badge.textContent,
          // How far the badge's near edge is past the icon's middle, toward its end side.
          pastMiddle: rtl ? i.left + i.width / 2 - b.right : b.left - (i.left + i.width / 2),
          // How far the badge's middle is below the icon's top edge.
          drop: b.top + b.height / 2 - i.top,
          fromBar: b.top - bar.getBoundingClientRect().top,
        };
      }),
    );
    expect(badges.length).toBeGreaterThan(0);
    for (const b of badges) {
      const what = b.text ? `number ${b.text}` : 'dot';
      expect(b.pastMiddle, `${what} leaves the icon's middle clear`).toBeGreaterThanOrEqual(3);
      expect(b.drop, `${what} is at the icon's top`).toBeLessThanOrEqual(6);
      expect(b.fromBar, `${what} and its 2px ring clear the bar's edge`).toBeGreaterThanOrEqual(3);
    }
  });
}

test('blocks-timeline--in-a-narrow-column: each dot is level with its date', async ({ page }) => {
  await open(page, 'blocks-timeline--in-a-narrow-column', 390);
  await page.waitForSelector('[data-slot="timeline-dot"]');
  const offsets = await page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="timeline-dot"]')].map((dot) => {
      const date = (dot.parentElement as HTMLElement).querySelector('[data-slot="timeline-date"]');
      const mid = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      };
      return Math.abs(mid(dot) - mid(date as Element));
    }),
  );
  expect(offsets.length).toBeGreaterThan(0);
  for (const o of offsets) expect(o).toBeLessThanOrEqual(1);
});
