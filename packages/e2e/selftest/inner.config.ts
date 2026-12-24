import { defineConfig, devices } from '@playwright/test';

/** What an app's own Playwright config looks like to the kit: run by ratchet.spec.ts, one scenario at a time. */
export default defineConfig({
  testDir: './inner',
  testMatch: 'scenario.spec.ts',
  // One directory a scenario: the scenarios run side by side, and each run empties its own first.
  outputDir: `./.results-inner/${process.env.SCENARIO}`,
  fullyParallel: true,
  retries: 0,
  workers: 2,
  reporter: 'json',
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
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
