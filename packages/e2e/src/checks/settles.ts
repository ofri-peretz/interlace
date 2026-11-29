import { frameDiff, finding } from '../model.js';
import type { Check } from './types.js';
import { settle } from '../settle.js';

/**
 * A ready page stays the same picture: several full-page frames a moment apart, on a slow CPU, all
 * alike. Chromium only (the slow CPU is a Chromium switch). The page is already open.
 */
export const settles: Check = async ({ page, entry, condition, config }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: config.settle.cpuRate });
  await page.reload();
  await settle(page);
  await page.waitForTimeout(100);
  const frames: Buffer[] = [];
  for (let i = 0; i < config.settle.frames; i++) {
    frames.push(await page.screenshot({ fullPage: true, animations: 'disabled' }));
    await page.waitForTimeout(60);
  }
  const changed = frameDiff(frames);
  return changed.length
    ? [finding('settles', entry.name, condition?.name, `frames ${changed.join(', ')} (counted from the second) differ from the one before`)]
    : [];
};
