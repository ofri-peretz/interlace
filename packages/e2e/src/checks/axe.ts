import { AxeBuilder } from '@axe-core/playwright';
import { finding } from '../model.js';
import type { Check } from './types.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/**
 * axe at WCAG 2.2 AA plus best practice. A condition's `axeRules` run as a second pass: an axe
 * builder given both tags and rules keeps only the rules, so asking for `color-contrast-enhanced`
 * beside the tags would silently stop checking everything else.
 */
export const axe: Check = async ({ page, entry, condition }) => {
  const passes = [new AxeBuilder({ page }).withTags(TAGS)];
  if (condition?.axeRules?.length) passes.push(new AxeBuilder({ page }).withRules(condition.axeRules));
  const seen = new Set<string>();
  const out = [];
  for (const pass of passes) {
    for (const v of (await pass.analyze()).violations) {
      if (seen.has(v.id)) continue;
      seen.add(v.id);
      const where = v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ');
      out.push(finding('axe', entry.name, condition?.name, `${v.id}: ${v.help} (${where})`));
    }
  }
  return out;
};
