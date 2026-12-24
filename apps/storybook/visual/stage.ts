import { expect, type Page } from '@playwright/test';

import { storyUrl, type Mode } from './matrix';
import { settle } from './settle';

type SeededWindow = Window & { __reseed?: () => void };

type Channel = {
  once: (event: string, listener: (payload: unknown) => void) => void;
  emit: (event: string, payload: unknown) => void;
};

type GlobalsUpdated = {
  globals: Record<string, unknown>;
  storyGlobals?: Record<string, unknown>;
};

/** What a fresh `storyUrl` leaves unsaid, said, so nothing carries over from the last mode. */
const DEFAULT_GLOBALS = {
  interlaceDir: 'ltr',
  interlaceTextSize: 'base',
  interlaceContrast: 'default',
};

/**
 * Move the story already on stage into another mode without loading the page
 * again: new viewport and globals, then a remount, so the component starts
 * over and its `play` runs again. Loading is most of a check's time.
 *
 * It throws if Storybook did not take a global, since the check would
 * otherwise pass by looking at the previous mode a second time.
 *
 * Module-level state survives a remount. A story that reads a condition once,
 * at import time, needs a load of its own.
 */
export async function restage(page: Page, id: string, mode: Mode): Promise<void> {
  await page.setViewportSize(mode.viewport);
  await page.evaluate(
    async ({ id, globals }) => {
      const channel = (window as unknown as { __STORYBOOK_ADDONS_CHANNEL__: Channel })
        .__STORYBOOK_ADDONS_CHANNEL__;
      const next = (event: string) =>
        new Promise<unknown>((resolve) => channel.once(event, resolve));
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo(0, 0);
      localStorage.clear();
      sessionStorage.clear();

      const updated = next('globalsUpdated');
      const rerendered = next('storyRendered');
      channel.emit('updateGlobals', { globals });
      const now = (await updated) as GlobalsUpdated;
      for (const [key, value] of Object.entries(globals)) {
        // A story's own globals win over the URL's too.
        if (now.storyGlobals && key in now.storyGlobals) continue;
        if (now.globals[key] !== value) {
          throw new Error(`Storybook did not take the global ${key}=${value}`);
        }
      }
      await rerendered;

      (window as SeededWindow).__reseed?.();
      const remounted = next('storyRendered');
      channel.emit('forceRemount', { storyId: id });
      await remounted;
    },
    { id, globals: { ...DEFAULT_GLOBALS, ...mode.globals } },
  );
  await rendered(page, id, mode);
}

/**
 * Put one story on stage, the same way every time.
 *
 * Every source of run-to-run difference is pinned here, so a failing
 * screenshot means the component changed and nothing else:
 *
 *   - Network: only the local Storybook is reachable. The preview's Google
 *     Fonts link is cut, so text renders in the image's own fonts whether or
 *     not the CDN answers on time. (Visual baselines are a layout and colour
 *     contract; the webfont is not ours to test.)
 *   - Time: `Date` is frozen, so "3 minutes ago" and calendars hold still.
 *   - Chance: `Math.random` is a seeded generator, so shuffles and generated
 *     sample data repeat.
 *   - Motion: finite animations are run to their end before anything is
 *     measured (see the last step). The config's `contextOptions.reducedMotion`
 *     makes the emulated media query `reduce`, so components that honour it
 *     skip their motion; the step still settles whatever does not.
 */
export async function stage(page: Page, id: string, mode: Mode): Promise<void> {
  await page.setViewportSize(mode.viewport);
  await page.route(
    (url) => url.hostname !== '127.0.0.1' && url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
  await page.addInitScript(() => {
    // mulberry32: small, fast, and the same sequence on every run.
    let seed = 0x1f2e3d4c;
    (window as SeededWindow).__reseed = () => {
      seed = 0x1f2e3d4c;
    };
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });

  await page.goto(storyUrl(id, mode), { waitUntil: 'load' });
  await rendered(page, id, mode);
}

/** Wait until the story on the page is done: rendered, in its scheme, played and settled. */
async function rendered(page: Page, id: string, mode: Mode): Promise<void> {
  // Storybook marks the body once the story has rendered (or errored).
  await page.waitForFunction(
    () =>
      document.body.classList.contains('sb-show-main') ||
      document.body.classList.contains('sb-show-errordisplay'),
  );
  const error = await page
    .locator('#error-message')
    .textContent()
    .catch(() => null);
  if (await page.locator('body.sb-show-errordisplay').count()) {
    throw new Error(`Story ${id} failed to render: ${error ?? 'unknown error'}`);
  }
  await expect(page.locator('#storybook-root')).toBeAttached();
  // The theme addon writes `.dark` from an effect, after the story has
  // rendered. Wait for <html> to carry the scheme the mode asks for, so the
  // colour change it sets off is over before anything is measured, rather
  // than caught a frame in with the light colours still showing. (The other
  // conditions are written during render, and a story may override them.)
  await page.waitForFunction(
    (dark) => document.documentElement.classList.contains('dark') === dark,
    mode.globals.theme === 'dark',
  );
  // A story's `play` function is where a story waits for its own motion (the
  // reveal of a StaggerList, say), and it starts after the body is marked.
  // Let it end first: the page is not staged while its play is still running.
  await page.waitForFunction(
    () => {
      const preview = (window as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } })
        .__STORYBOOK_PREVIEW__;
      const phase = preview?.currentRender?.phase;
      return phase === undefined || ['finished', 'errored', 'aborted'].includes(phase);
    },
    undefined,
    { timeout: 10_000 },
  );
  await page.evaluate(settle);
}
