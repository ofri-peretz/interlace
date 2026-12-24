import { test as base, type BrowserContext } from '@playwright/test';

export const test = process.env.BENCH_REUSE
  ? base.extend<object, { shared: BrowserContext }>({
      shared: [
        async ({ browser }, use) => {
          const c = await browser.newContext({
            baseURL: 'http://127.0.0.1:6007',
            reducedMotion: 'reduce',
            viewport: { width: 1280, height: 720 },
          });
          await use(c);
          await c.close();
        },
        { scope: 'worker' },
      ],
      page: async ({ shared }, use) => {
        const p = await shared.newPage();
        await use(p);
        await p.close();
      },
    })
  : base;
