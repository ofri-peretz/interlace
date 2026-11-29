import { finding } from '../model.js';
import type { Check } from './types.js';

/** With motion on, scroll briskly: every block that arrives on scroll has arrived within five seconds. */
export const revealsArrived: Check = async ({ page, entry, config }) => {
  await page.evaluate(async () => {
    const end = document.documentElement.scrollHeight;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let y = 0; y <= end; y += innerHeight / 2) {
      window.scrollTo(0, y);
      await frame();
    }
  });
  const left = () =>
    page.evaluate((selector) => {
      return [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => Number(getComputedStyle(el).opacity) < 0.99)
        .map(
          (el) =>
            `"${(el.textContent ?? '').trim().slice(0, 40)}" revealed=${el.dataset.revealed} animations=${el.getAnimations().map((a) => a.playState)}`,
        );
    }, config.selectors.reveal);
  const deadline = Date.now() + 5000;
  let waiting = await left();
  while (waiting.length && Date.now() < deadline) {
    await page.waitForTimeout(100);
    waiting = await left();
  }
  return waiting.length
    ? [finding('reveals-arrived', entry.name, undefined, `${waiting.length} still not arrived after 5s: ${waiting.join('; ')}`)]
    : [];
};
