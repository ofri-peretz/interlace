// `reflow` beside a classic scrollbar. Playwright hides scrollbars by default, which makes clientWidth
// equal innerWidth on every other fixture; here the 15px scrollbar is real, so a check that measures
// against innerWidth instead of clientWidth misses an overflow narrower than the scrollbar.
import { expect, test } from '@playwright/test';
import { reflow } from '../src/checks/index.js';
import { resolveConfig, type PageEntry } from '../src/model.js';
import { settle } from '../src/settle.js';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] }, viewport: { width: 1280, height: 720 } });

const entry = (name: string): PageEntry => ({ name, path: `/${name}/`, route: `/${name}` });
const { config } = resolveConfig({ pages: [entry('clean-scrollbar')] });

async function measure(page: import('@playwright/test').Page, name: string) {
  await page.goto(`/${name}/`);
  await settle(page);
  const widths = await page.evaluate(() => ({ inner: innerWidth, client: document.documentElement.clientWidth }));
  const findings = await reflow({ page, entry: entry(name), config });
  return { widths, findings };
}

test('a page that fits beside a vertical scrollbar is not flagged', async ({ page }) => {
  const { widths, findings } = await measure(page, 'clean-scrollbar');
  expect(widths.inner - widths.client, 'the scrollbar takes room').toBeGreaterThan(10);
  expect(findings.map((f) => f.measured)).toEqual([]);
});

test('an overflow narrower than the scrollbar is still flagged', async ({ page }) => {
  const { widths, findings } = await measure(page, 'broken-reflow-scrollbar');
  expect(widths.inner - widths.client, 'the scrollbar takes room').toBeGreaterThan(10);
  expect(findings.map((f) => f.measured).join('\n')).toMatch(/scrolls sideways by [1-9]\d?px/);
});
