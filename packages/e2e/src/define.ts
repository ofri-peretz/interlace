import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import {
  axe,
  cls,
  firstPaintSolid,
  headerOnTop,
  reflow,
  revealsArrived,
  scriptDirection,
  settles,
  structure,
  watchFirstPaint,
  watchLayoutShift,
  type Check,
} from './checks/index.js';
import {
  DESKTOP,
  PHONE,
  TABLET,
  finding,
  judge,
  resolveConfig,
  resultId,
  unknownKnown,
  type CheckId,
  type Condition,
  type Judged,
  type PageChecksConfig,
  type PageEntry,
  type ResolvedConfig,
} from './model.js';
import { uncovered } from './routes.js';
import { settle } from './settle.js';
import { expect, test } from './test.js';

/** The failures the team knows about, from the known-failures file (`{ "known": ["axe home dark-390"] }`). */
export function readKnown(file: string): string[] {
  let raw: string;
  try {
    raw = readFileSync(resolve(file), 'utf8');
  } catch {
    return [];
  }
  const known = (JSON.parse(raw) as { known?: unknown }).known;
  if (!Array.isArray(known) || known.some((k) => typeof k !== 'string'))
    throw new Error(`${file}: "known" must be a list of ids such as "axe home dark-390"`);
  return known as string[];
}

const WIDTHS = { phone: 390, tablet: TABLET.width, desktop: DESKTOP.width } as const;

/** Every result is an annotation (an agent reads them in the JSON reporter); a red one throws its sentences. */
function report(known: readonly string[], results: Judged[]): void {
  const { problems, expected } = judge(known, results);
  for (const r of results)
    test.info().annotations.push({
      type: 'check',
      description: JSON.stringify({
        id: r.id,
        result: r.findings.length ? (expected.includes(r.id) ? 'known' : 'fail') : 'pass',
        findings: r.findings,
      }),
    });
  if (problems.length) throw new Error(problems.join('\n\n'));
}

async function open(page: Page, entry: PageEntry, condition?: Condition): Promise<void> {
  if (condition?.storage)
    await page.addInitScript((s) => {
      for (const [k, v] of Object.entries(s)) window.localStorage.setItem(k, v);
    }, condition.storage);
  for (const text of entry.expectConsole ?? [])
    test.info().annotations.push({ type: 'console-error', description: text });
  const res = await page.goto(entry.path);
  const want = entry.status ?? 200;
  expect(res?.status(), `${entry.path} status`).toBe(want);
  await settle(page);
}

/** Runs the checks the page is not excused from, each judged under its own id. */
async function run(
  known: readonly string[],
  entry: PageEntry,
  config: ResolvedConfig,
  page: Page,
  condition: Condition | undefined,
  checks: [CheckId, Check, string?][],
): Promise<void> {
  const results: Judged[] = [];
  for (const [id, check, cond] of checks) {
    const reason = entry.skip?.[id];
    if (reason) {
      test.info().annotations.push({ type: 'skipped-check', description: `${id} on ${entry.name}: ${reason}` });
      continue;
    }
    const findings = await check({ page, entry, condition, config });
    results.push({ id: resultId(id, entry.name, cond ?? condition?.name), findings });
  }
  report(known, results);
}

const use = (c: Condition) => ({
  viewport: c.viewport,
  ...(c.colorScheme ? { colorScheme: c.colorScheme } : {}),
  ...(c.deviceScaleFactor ? { deviceScaleFactor: c.deviceScaleFactor } : {}),
  ...(c.reducedMotion ? { motion: c.reducedMotion } : {}),
});

/**
 * Registers the page checks: every page of the list, in every reading condition, plus the guards on
 * every test. Call it from a spec file. Throws at load, naming each problem, if the config is wrong.
 */
export function definePageChecks(input: PageChecksConfig): void {
  const { config, problems } = resolveConfig(input);
  if (problems.length) throw new Error(`the page checks are misconfigured:\n- ${problems.join('\n- ')}`);
  const known = readKnown(config.known);
  const ids: string[] = [];
  const reg = (check: CheckId, page: string, condition?: string) => {
    const id = resultId(check, page, condition);
    ids.push(id);
    return id;
  };
  const named = (names: readonly string[]) => config.pages.filter((p) => names.includes(p.name));

  test.use({ hosts: config.hosts, now: config.now, motion: 'reduce' });

  test.describe('page list', () => {
    if (input.routes) {
      const { dir, adapter } = input.routes;
      reg('route-coverage', '');
      test('every route is in the page list', () => {
        const gap = uncovered(dir, adapter, config.pages);
        const findings = gap.length
          ? [finding('route-coverage', 'routes', undefined, `not in the page list: ${gap.join(', ')}`)]
          : [];
        report(known, [{ id: resultId('route-coverage'), findings }]);
      });
    }
    test('the known failures name checks that exist', () => {
      expect(
        unknownKnown(known, ids),
        'ids in the known-failures file that no check produces (a page or condition was renamed or removed): delete them',
      ).toEqual([]);
    });
  });

  test.describe('structure', () => {
    for (const p of config.pages) {
      reg('structure', p.name);
      test(`${p.name}: one h1, a title, a main landmark, a skip link to it`, async ({ page }) => {
        await open(page, p);
        await run(known, p, config, page, undefined, [['structure', structure]]);
      });
    }
  });

  for (const c of config.conditions) {
    test.describe(c.name, () => {
      test.use(use(c));
      for (const p of config.pages) {
        reg('axe', p.name, c.name);
        reg('reflow', p.name, c.name);
        test(`${p.name}: axe finds nothing, no sideways scroll`, async ({ page }) => {
          await open(page, p, c);
          await run(known, p, config, page, c, [
            ['axe', axe],
            ['reflow', reflow],
          ]);
        });
      }
    });
  }

  test.describe('script direction', () => {
    for (const p of config.pages) {
      reg('script-direction', p.name);
      test(`${p.name}: every run of a marked script has its language and direction`, async ({ page }) => {
        await open(page, p);
        await run(known, p, config, page, undefined, [['script-direction', scriptDirection]]);
      });
    }
  });

  test.describe('the header stays on top', () => {
    for (const viewport of [PHONE, DESKTOP]) {
      test.describe(String(viewport.width), () => {
        test.use({ viewport });
        for (const p of config.pages) {
          reg('header-on-top', p.name, String(viewport.width));
          test(`${p.name}: nothing paints over the header while scrolling`, async ({ page }) => {
            await open(page, p);
            await run(known, p, config, page, undefined, [['header-on-top', headerOnTop, String(viewport.width)]]);
          });
        }
      });
    }
  });

  test.describe('motion on', () => {
    test.use({ motion: 'no-preference', viewport: PHONE });
    for (const p of config.pages) {
      reg('reveals-arrived', p.name);
      test(`${p.name}: every block that arrives on scroll has arrived`, async ({ page }) => {
        await open(page, p);
        await run(known, p, config, page, undefined, [['reveals-arrived', revealsArrived]]);
      });
    }
    for (const f of config.firstPaint) {
      const p = named([f.page])[0] as PageEntry;
      reg('first-paint-solid', p.name);
      test(`${p.name}: the largest content is solid on the first frame`, async ({ page }) => {
        await page.addInitScript(watchFirstPaint, f.selector);
        await open(page, p);
        await run(known, p, config, page, undefined, [['first-paint-solid', firstPaintSolid(f.selector)]]);
      });
    }
  });

  test.describe('layout shift', () => {
    test.use({ viewport: PHONE });
    for (const p of named(config.clsPages)) {
      reg('cls', p.name);
      test(`${p.name}: the layout does not shift once the page is ready`, async ({ page }) => {
        await page.addInitScript(watchLayoutShift);
        await open(page, p);
        await run(known, p, config, page, undefined, [['cls', cls]]);
      });
    }
  });

  test.describe('a ready page does not change between screenshots', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'uses Chromium CPU throttling');
    for (const [name, width] of Object.entries(WIDTHS)) {
      test.describe(name, () => {
        test.use({ viewport: { width, height: 900 } });
        for (const p of named(config.settle.pages)) {
          reg('settles', p.name, name);
          test(`${p.name}: the same picture, frame after frame`, async ({ page }) => {
            await open(page, p);
            await run(known, p, config, page, undefined, [['settles', settles, name]]);
          });
        }
      });
    }
  });
}
