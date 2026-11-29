import { finding, scriptProblems, type Seen } from '../model.js';
import type { Check } from './types.js';

/** Every run of a configured script carries its language and reads in its direction. */
export const scriptDirection: Check = async ({ page, entry, config }) => {
  const sources = config.scripts.map((s) => s.range.source);
  const seen: Seen[] = await page.evaluate((srcs) => {
    const any = srcs.map((s) => new RegExp(s, 'u'));
    const out: { text: string; lang: string; dir: string }[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement;
      const text = walk.currentNode.textContent ?? '';
      if (!el || el.closest('script, style, noscript') || !any.some((r) => r.test(text))) continue;
      out.push({
        text,
        lang: el.closest('[lang]')?.getAttribute('lang') ?? '',
        dir: getComputedStyle(el).direction,
      });
    }
    return out;
  }, sources);
  return scriptProblems(seen, config.scripts).map((m) =>
    finding('script-direction', entry.name, undefined, m),
  );
};
