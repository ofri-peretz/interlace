/**
 * Nightly visual regression (VRT): Lost Pixel in OSS mode, strict.
 *
 * Every story at 320, 375 and 1280 px, 0 px threshold, in one reading mode per run. `VRT_MODE`
 * picks it (light, dark, rtl): Lost Pixel builds story URLs with args only, so the mode's
 * Storybook globals are applied by reloading the story with `globals=` before the shot.
 *
 * Runs only inside the pinned Lost Pixel image (scripts/vrt.sh), so a laptop and CI render the
 * same pixels. CI: .github/workflows/cq-vrt.yml. Node built-ins only: the image loads this file alone.
 */
import { readFileSync } from 'node:fs';

const MODES: Record<string, string> = {
  light: 'theme:light',
  dark: 'theme:dark',
  rtl: 'theme:light;interlaceDir:rtl',
};
const mode = process.env.VRT_MODE ?? 'light';
if (!(mode in MODES)) throw new Error(`VRT_MODE must be one of ${Object.keys(MODES).join(', ')}`);

const root = `.lostpixel/${mode}`;

/** Lost Pixel's story list carries no tags, so read them from the build's index. */
const index = JSON.parse(readFileSync('storybook-static/index.json', 'utf8')) as {
  entries: Record<string, { id: string; tags?: string[] }>;
};
const optedOut = new Set(
  Object.values(index.entries)
    .filter((e) => e.tags?.includes('no-visual'))
    .map((e) => e.id),
);

export const config = {
  generateOnly: true,
  // Update mode copies every new shot over its baseline; it must not fail for doing so.
  failOnDifference: !process.env.VRT_UPDATE,
  threshold: 0,
  shotConcurrency: 2,
  flakynessRetries: 0,
  imagePathBaseline: `${root}/baseline`,
  imagePathCurrent: `${root}/current`,
  imagePathDifference: `${root}/difference`,
  storybookShots: {
    storybookUrl: './storybook-static',
    breakpoints: [320, 375, 1280],
  },
  // A story tagged `no-visual` opts out, as it does in the Playwright matrix. VRT_ONLY narrows a
  // local run to the story ids containing it.
  filterShot: (shot: { id: string }) =>
    !optedOut.has(shot.id) && (!process.env.VRT_ONLY || shot.id.includes(process.env.VRT_ONLY)),
  beforeScreenshot: async (page: {
    url(): string;
    clock: { install(o: { time: Date }): Promise<void> };
    goto(url: string, o: { waitUntil: 'load' }): Promise<unknown>;
    addStyleTag(o: { content: string }): Promise<unknown>;
    evaluate(fn: () => unknown): Promise<unknown>;
  }) => {
    // Fixed clock and the mode's globals, then a reload so the story renders under both.
    await page.clock.install({ time: new Date('2025-01-01T12:00:00Z') });
    const url = new URL(page.url());
    url.searchParams.set('globals', MODES[mode]);
    await page.goto(url.toString(), { waitUntil: 'load' });
    await page.addStyleTag({
      content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}',
    });
    await page.evaluate(() => document.fonts.ready);
  },
};
