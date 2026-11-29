import { finding } from '../model.js';
import type { Check } from './types.js';

/** The page does not scroll sideways: the document is no wider than the window. */
export const reflow: Check = async ({ page, entry, condition }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  return overflow > 0
    ? [finding('reflow', entry.name, condition?.name, `the page scrolls sideways by ${overflow}px`)]
    : [];
};
