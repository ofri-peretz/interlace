import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tasks.vitest.test.js'],
    env: {
      VITE_BENCH_PLANT: process.env.BENCH_PLANT ?? '',
      VITE_BENCH_ONE: process.env.BENCH_ONE ?? '',
    },
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright({ launchOptions: { channel: 'chrome' } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});
