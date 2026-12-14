/**
 * Nightly visual regression (VRT): Lost Pixel in OSS mode, strict.
 *
 * Every story at 320, 375, 768, 1024 and 1440 px, 0 px threshold, in one reading mode per run.
 * `VRT_MODE` picks it (light, dark, rtl): Lost Pixel builds story URLs with args only, so the
 * mode's Storybook globals are applied by reloading the story with `globals=` before the shot.
 *
 * A story whose component is not built for phones sets `parameters.minViewport` (its component's
 * MIN_VIEWPORT; src/__tests__/vrt-scope.lock.test.ts holds every story to it) and is not shot
 * below it. Those skipped widths are written to `.lostpixel/<mode>/skipped.md`, so "not
 * supported on purpose" is listed rather than silent.
 *
 * Before each shot the page is checked for layout breakage (`layoutProblems`): the page must not
 * scroll sideways, and nothing may stick out past the viewport's edge unless a scroll or clip
 * region holds it. Each problem is a row in `.lostpixel/<mode>/layout.md`; cq-vrt.yml fails on
 * any row and lists them in the `vrt-drift` issue.
 *
 * Runs only inside the pinned Lost Pixel image (scripts/vrt.sh), so a laptop and CI render the
 * same pixels. CI: .github/workflows/cq-vrt.yml. Node built-ins only: the image loads this file alone.
 */
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';

/** Phone, large phone, tablet, laptop, desktop. */
export const BREAKPOINTS = [320, 375, 768, 1024, 1440];

/** The widths a story is shot at: every breakpoint from its `minViewport` up. */
export const breakpointsFor = (parameters: { minViewport?: number }): number[] =>
  BREAKPOINTS.filter((w) => w >= (parameters.minViewport ?? 0));

/**
 * Whether a story falls in this job's slice, `VRT_SHARD=k/n` (1-based): cq-vrt.yml splits each
 * mode across n jobs so none runs long. A story's widths stay together, keyed on its id.
 */
export const inShard = (id: string, shard = process.env.VRT_SHARD): boolean => {
  if (!shard) return true;
  const [k, n] = shard.split('/').map(Number);
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % n === k - 1;
};

/**
 * Layout breakage on the page as it stands, one line per problem. Runs in the browser through
 * `page.evaluate`, so it must not reach anything outside its own body.
 */
export function layoutProblems(): string[] {
  const root = document.documentElement;
  const vw = root.clientWidth;
  const problems: string[] = [];
  if (root.scrollWidth > vw + 1) {
    problems.push(`page scrolls sideways: ${root.scrollWidth}px wide in a ${vw}px viewport`);
  }
  // A scroll region (DataTable) or a clip region holds its own overflow: that is not breakage.
  const held = (el: Element) => {
    for (let p = el.parentElement; p && p !== document.body && p !== root; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible') return true;
    }
    return false;
  };
  const name = (el: Element) => {
    const slot = el.getAttribute('data-slot') ?? el.getAttribute('data-testid');
    return `<${el.tagName.toLowerCase()}${slot ? ` ${slot}` : ''}>`;
  };
  const reported: Element[] = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (reported.length >= 5) break;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right <= vw + 1 && r.left >= -1) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (held(el) || reported.some((o) => o.contains(el))) continue;
    reported.push(el);
    problems.push(
      `${name(el)} runs ${Math.round(r.right > vw ? r.right - vw : -r.left)}px past the ${r.right > vw ? 'right' : 'left'} edge`,
    );
  }
  return problems;
}

const MODES: Record<string, string> = {
  light: 'theme:light',
  dark: 'theme:dark',
  rtl: 'theme:light;interlaceDir:rtl',
};
const mode = process.env.VRT_MODE ?? 'light';
if (!(mode in MODES)) throw new Error(`VRT_MODE must be one of ${Object.keys(MODES).join(', ')}`);

const root = `.lostpixel/${mode}`;
/** One markdown table row in `.lostpixel/<mode>/<file>`; scripts/vrt.sh clears them per run. */
const report = (file: string, ...cells: (string | number)[]) => {
  mkdirSync(root, { recursive: true });
  appendFileSync(`${root}/${file}`, `| ${[mode, ...cells].join(' | ')} |\n`);
};

/** Lost Pixel's story list carries no tags, so read them from the build's index. */
let optedOut: Set<string> | undefined;
const isOptedOut = (id: string) => {
  optedOut ??= new Set(
    Object.values(
      (
        JSON.parse(readFileSync('storybook-static/index.json', 'utf8')) as {
          entries: Record<string, { id: string; tags?: string[] }>;
        }
      ).entries,
    )
      .filter((e) => e.tags?.includes('no-visual'))
      .map((e) => e.id),
  );
  return optedOut.has(id);
};

export const config = {
  generateOnly: true,
  // Update mode copies every new shot over its baseline; it must not fail for doing so.
  failOnDifference: !process.env.VRT_UPDATE,
  threshold: 0,
  // A runner has 4 cores. Run length is held down by VRT_SHARD (cq-vrt.yml), not by waiting.
  shotConcurrency: 4,
  flakynessRetries: 0,
  // Lost Pixel sleeps ~2 s a shot by default (1 s after the last request, 1 s before the shot):
  // nine tenths of a shot's time. `beforeScreenshot` waits on the story's own done marker instead.
  waitBeforeScreenshot: 0,
  waitForFirstRequest: 0,
  waitForLastRequest: 0,
  imagePathBaseline: `${root}/baseline`,
  imagePathCurrent: `${root}/current`,
  imagePathDifference: `${root}/difference`,
  // Lost Pixel 3.22 opens a shot's page at its breakpoint width only when this returns a config;
  // without it the page loads at 1280px and `beforeScreenshot` (the layout probe) runs there,
  // before the resize to the breakpoint, so it never sees a 320px overflow.
  configureBrowser: () => ({}),
  storybookShots: {
    storybookUrl: './storybook-static',
    breakpoints: BREAKPOINTS,
  },
  // A story tagged `no-visual` opts out, as it does in the Playwright matrix. VRT_ONLY narrows a
  // run to the story ids containing it.
  filterShot: (shot: {
    id: string;
    parameters?: { minViewport?: number; lostpixel?: { breakpoints?: number[] } };
  }) => {
    if (isOptedOut(shot.id)) return false;
    if (process.env.VRT_ONLY && !shot.id.includes(process.env.VRT_ONLY)) return false;
    if (!inShard(shot.id)) return false;
    // Lost Pixel 3.22 reads a story's widths from `parameters.lostpixel.breakpoints` right after
    // this filter, on the same parameters object: setting it here is its one per-story hook.
    const { parameters } = shot;
    if (parameters?.minViewport) {
      const widths = breakpointsFor(parameters);
      parameters.lostpixel = { ...parameters.lostpixel, breakpoints: widths };
      const skipped = BREAKPOINTS.filter((w) => !widths.includes(w));
      if (skipped.length) report('skipped.md', `\`${shot.id}\``, skipped.join(', '), parameters.minViewport);
    }
    return true;
  },
  beforeScreenshot: async (
    page: {
    url(): string;
    viewportSize(): { width: number } | null;
    clock: { install(o: { time: Date }): Promise<void> };
    goto(url: string, o: { waitUntil: 'load' }): Promise<unknown>;
    addInitScript<A>(fn: (a: A) => void, a: A): Promise<unknown>;
    evaluate<T>(fn: () => T): Promise<T>;
    waitForFunction(fn: () => boolean): Promise<unknown>;
    },
    { shotName }: { shotName: string },
  ) => {
    // Fixed clock and the mode's globals, then a reload so the story renders under both.
    await page.clock.install({ time: new Date('2025-01-01T12:00:00Z') });
    // No motion from the first frame: added after `play`, it cut transitions mid-way and 8 of 18
    // repeat shots differed; added before the story mounts, 0 of 21 did.
    await page.addInitScript((css) => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);
      });
    }, '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}');
    const url = new URL(page.url());
    url.searchParams.set('globals', MODES[mode]);
    await page.goto(url.toString(), { waitUntil: 'load' });
    // preview.ts `afterEach` sets this once the story, its `play` included, has finished.
    await page.waitForFunction(() => document.body.hasAttribute('data-play-done'));
    await page.evaluate(() => document.fonts.ready);
    // Two frames, so the last paint the story asked for has landed.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const problem of await page.evaluate(layoutProblems)) {
      report('layout.md', `\`${shotName}\``, page.viewportSize()?.width ?? '?', problem);
    }
  },
};
