import { defineConfig, devices } from '@playwright/test';

/**
 * The kit's own end to end: each check is run against a hand-built broken page and a clean one
 * (direct.spec.ts), and the whole of `definePageChecks` is run as an app would, in a process of its
 * own, and judged by its exit and its report (ratchet.spec.ts). Run it with `npm run selftest`, in
 * the pinned Playwright image. No retries: a retry hides a flaky check.
 */
export default defineConfig({
  testDir: '.',
  testMatch: ['direct.spec.ts', 'ratchet.spec.ts', 'scrollbar.spec.ts'],
  outputDir: './.results',
  fullyParallel: true,
  // Every core: the runner has four and Playwright's default is half of them.
  workers: process.env.CI ? '100%' : undefined,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['dot'], ['github']] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4180',
    timezoneId: 'America/New_York',
    locale: 'en-US',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node fixtures/serve.mjs',
    cwd: '..',
    url: 'http://127.0.0.1:4180/clean/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
