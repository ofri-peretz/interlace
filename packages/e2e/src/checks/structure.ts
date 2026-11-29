import { finding } from '../model.js';
import type { Check } from './types.js';

/** The id the skip link must point at, from the main selector: `main#main` is `#main`. */
export const skipHref = (mainSelector: string) => `#${/#([\w-]+)/.exec(mainSelector)?.[1] ?? 'main'}`;

/** One h1, a title, one main landmark, and a skip link that is the first Tab stop and reaches main. */
export const structure: Check = async ({ page, entry, condition, config }) => {
  const out: string[] = [];
  if (entry.redirectsTo && !entry.redirectsTo.test(page.url()))
    out.push(`the page ended at ${page.url()}, not at ${entry.redirectsTo}`);
  const facts = await page.evaluate(
    (main) => ({
      h1: document.querySelectorAll('h1').length,
      title: document.title.trim(),
      main: document.querySelectorAll(main).length,
    }),
    config.selectors.main,
  );
  if (facts.h1 !== 1) out.push(`${facts.h1} h1 elements, want 1`);
  if (!facts.title) out.push('the title is empty');
  if (facts.main !== 1) out.push(`${facts.main} elements match ${config.selectors.main}, want 1`);
  await page.keyboard.press('Tab');
  const stop = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      href: el.getAttribute('href'),
      visible: r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden',
    };
  });
  const want = skipHref(config.selectors.main);
  if (!stop) out.push('nothing took focus on the first Tab');
  else if (stop.href !== want) out.push(`the first Tab stop is <${stop.tag}> with href ${stop.href}, want a link to ${want}`);
  else if (!stop.visible) out.push('the skip link is focused but not visible');
  return out.map((m) => finding('structure', entry.name, condition?.name, m));
};
