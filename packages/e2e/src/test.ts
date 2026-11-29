import { expect, test as base, type Page } from '@playwright/test';
import { DEFAULT_NOW, finding, fixMessage, isStray } from './model.js';

export { expect };
export { settle } from './settle.js';

interface Options {
  /** Hosts a page may talk to besides the app's own. */
  hosts: readonly string[];
  /** The fixed day every test runs on. */
  now: string;
  /** The reader's motion setting for every page; unset leaves the app's own config alone. */
  motion: 'reduce' | 'no-preference' | undefined;
}

interface Fixtures {
  /** Requests the page made to a host it should not talk to. */
  strayRequests: string[];
  consoleErrors: string[];
  guards: void;
}

/** Install the guards on a page: a fixed clock, no request to a stray host, every error recorded. */
export async function guard(
  page: Page,
  o: { strayRequests: string[]; consoleErrors: string[]; hosts: readonly string[]; now: string; baseURL?: string },
): Promise<void> {
  const own = ['127.0.0.1', 'localhost', ...(o.baseURL ? [new URL(o.baseURL).hostname] : []), ...o.hosts];
  page.on('pageerror', (e) => o.consoleErrors.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') o.consoleErrors.push(`console: ${m.text()}`);
  });
  await page.clock.install({ time: new Date(o.now) });
  await page.route(
    (url) => isStray(url.href, own),
    (route) => {
      o.strayRequests.push(route.request().url());
      return route.abort('blockedbyclient');
    },
  );
}

/**
 * Playwright's `test`, extended: every `page` has a fixed day, no request to a stray host and a
 * record of console errors, and every test fails after it if either list is not empty (unless the
 * test already failed). A test that expects an error names a piece of its text in a `console-error`
 * annotation.
 */
export const test = base.extend<Fixtures & Options>({
  hosts: [[], { option: true }],
  now: [DEFAULT_NOW, { option: true }],
  motion: [undefined, { option: true }],
  strayRequests: async ({}, use) => use([]),
  consoleErrors: async ({}, use) => use([]),
  page: async ({ page, strayRequests, consoleErrors, hosts, now, motion, baseURL }, use) => {
    if (motion) await page.emulateMedia({ reducedMotion: motion });
    await guard(page, { strayRequests, consoleErrors, hosts, now, baseURL });
    await use(page);
  },
  guards: [
    async ({ strayRequests, consoleErrors }, use, info) => {
      await use();
      if (info.status !== info.expectedStatus) return;
      const expected = info.annotations.filter((a) => a.type === 'console-error').map((a) => a.description ?? '');
      const unexpected = consoleErrors.filter((e) => !expected.some((ok) => ok && e.includes(ok)));
      const found = [
        ...(strayRequests.length
          ? [finding('stray-requests', info.title, undefined, `requests to a host the app should not talk to: ${strayRequests.join(', ')}`)]
          : []),
        ...(unexpected.length ? [finding('console-errors', info.title, undefined, unexpected.join(' | '))] : []),
      ];
      if (found.length) throw new Error(found.map(fixMessage).join('\n'));
    },
    { auto: true },
  ],
});
