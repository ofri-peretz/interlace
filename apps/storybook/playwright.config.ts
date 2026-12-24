import { defineConfig, devices } from '@playwright/test';

/**
 * Visual-baseline runner for the woven signature kit (visual/kit.spec.ts).
 *
 * Serves the BUILT storybook (`storybook-static`) — the same artifact CI
 * ships — never the dev server, whose lazy compilation makes first-paint
 * timing nondeterministic. Build first: `npm run build-storybook`.
 *
 * Baselines are platform-suffixed by Playwright (`-darwin` locally,
 * `-linux` in CI); both sets are committed. The CI job bootstraps the
 * linux set through visual-baselines.yml. Nightly VRT is Lost Pixel (cq-vrt.yml).
 */
export default defineConfig({
  testDir: './visual',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // The default is half the cores: 2 of the CI runner's 4. Pages here wait
  // on the browser, not the CPU, so every core gets a worker.
  workers: process.env.CI ? '100%' : undefined,
  // `dot` in CI: a thousand-line `list` buries the one failure.
  reporter: process.env.CI ? [['dot'], ['github']] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:6007',
    // The determinism contract: reduce completes every draw instantly.
    launchOptions: process.env.BENCH_NOROUTE
      ? { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] }
      : {},
    // A context option: directly under `use` Playwright ignores it silently.
    contextOptions: { reducedMotion: 'reduce' },
    // Canvas is Desktop Chrome's 1280×720 @1x (the project spread below
    // supplies it — a top-level viewport here would be dead config, as
    // project-level `use` wins). Baselines are cut at that size.
  },
  projects: [
    {
      name: 'chromium',
      testMatch: 'kit.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Every component × six reading conditions (visual/matrix.ts). Runs in
      // the pinned image only, so baselines carry no platform suffix: there
      // is one platform. Grouped by condition, one folder each.
      name: 'matrix',
      testMatch: 'matrix.spec.ts',
      snapshotPathTemplate: '{testDir}/baselines/{arg}{ext}',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Axe, reflow and visible focus across the same matrix. No baselines:
      // results are judged against visual/a11y-known.json. The phone bar (one row,
      // 44px targets, clear of the mark) is here because CI runs this project.
      name: 'a11y',
      testMatch: [
        'a11y-matrix.spec.ts',
        'stage.spec.ts',
        'reduced-motion.spec.ts',
        'topbar-row.spec.ts',
        'marks-on-target.spec.ts',
      ],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npx --yes http-server storybook-static -p 6007 -s',
    url: 'http://127.0.0.1:6007/iframe.html',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
