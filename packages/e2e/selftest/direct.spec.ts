// Each check, run on its own against hand-built pages: the broken page turns exactly its check red,
// in the conditions where it should, and the clean page turns none red.
import { expect, test, type Page } from '@playwright/test';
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
} from '../src/checks/index.js';
import {
  CONDITIONS,
  DESKTOP,
  PHONE,
  resolveConfig,
  withStorage,
  type CheckId,
  type Condition,
  type PageEntry,
} from '../src/model.js';
import { settle } from '../src/settle.js';

const conditions = withStorage(CONDITIONS, {
  'text-150-390': { 'fixture-text-size': '2xl' },
  'contrast-more-390': { 'fixture-contrast': 'more' },
});
const NARROW = ['dark-390', 'reflow-320', 'text-150-390', 'contrast-more-390'];

/** The page each broken fixture is for, the check it must turn red, and where it must (default: everywhere). */
const BROKEN: Record<string, { check: CheckId; where?: string[]; says: RegExp }> = {
  'broken-structure': { check: 'structure', says: /2 h1 elements, want 1/ },
  'broken-structure-skip': { check: 'structure', says: /first Tab stop is <a> with href \/clean\/, want a link to #main/ },
  'broken-structure-main': { check: 'structure', says: /0 elements match main#main, want 1/ },
  'broken-axe': { check: 'axe', says: /image-alt/ },
  'broken-target-size': { check: 'axe', says: /target-size/ },
  'broken-reflow': { check: 'reflow', where: NARROW, says: /scrolls sideways by \d+px/ },
  'broken-script-direction': { check: 'script-direction', says: /lang=none dir=ltr|lang=he dir=ltr/ },
  'broken-header': { check: 'header-on-top', says: /painted over the header/ },
  'broken-reveals': { check: 'reveals-arrived', says: /Never arrives/ },
  'broken-settles': { check: 'settles', says: /differ from the one before/ },
  'broken-cls': { check: 'cls', says: /layout shift 0\.\d+/ },
  'broken-first-paint': { check: 'first-paint-solid', says: /opacity 0\.\d+|opacity 0 / },
};
const PAGES = ['clean', ...Object.keys(BROKEN)];

const entry = (name: string): PageEntry => ({ name, path: `/${name}/`, route: `/${name}` });
const { config } = resolveConfig({ pages: PAGES.map(entry), conditions });

async function open(page: Page, name: string, c?: Condition) {
  if (c?.storage)
    await page.addInitScript((s) => {
      for (const [k, v] of Object.entries(s)) window.localStorage.setItem(k, v);
    }, c.storage);
  const res = await page.goto(`/${name}/`);
  expect(res?.status()).toBe(200);
  await settle(page);
}

/** The check turns red exactly where it should, and says what it saw. */
async function expectRed(check: CheckId, name: string, findings: { measured: string; fix: string }[], red: boolean) {
  const broken = BROKEN[name];
  if (red) {
    expect(findings, `${check} must be red on ${name}`).not.toHaveLength(0);
    expect(findings.map((f) => f.measured).join('\n')).toMatch(broken!.says);
    for (const f of findings) expect(f.fix.length).toBeGreaterThan(10);
  } else {
    expect(findings.map((f) => f.measured), `${check} must be green on ${name}`).toEqual([]);
  }
}

const redOn = (name: string, check: CheckId, where?: string) => {
  const b = BROKEN[name];
  return b?.check === check && (!b.where || (where !== undefined && b.where.includes(where)));
};

for (const name of PAGES) {
  test.describe(name, () => {
    const once: [CheckId, Check][] = [
      ['structure', structure],
      ['script-direction', scriptDirection],
    ];
    for (const [id, check] of once)
      test(`${id}`, async ({ page }) => {
        await open(page, name);
        await expectRed(id, name, await check({ page, entry: entry(name), config }), redOn(name, id));
      });

    for (const c of conditions)
      test.describe(c.name, () => {
        test.use({
          viewport: c.viewport,
          ...(c.colorScheme ? { colorScheme: c.colorScheme } : {}),
          ...(c.deviceScaleFactor ? { deviceScaleFactor: c.deviceScaleFactor } : {}),
        });
        for (const [id, check] of [['axe', axe] as const, ['reflow', reflow] as const])
          test(id, async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await open(page, name, c);
            await expectRed(id, name, await check({ page, entry: entry(name), condition: c, config }), redOn(name, id, c.name));
          });
      });

    for (const viewport of [PHONE, DESKTOP])
      test(`header-on-top at ${viewport.width}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await open(page, name);
        await expectRed('header-on-top', name, await headerOnTop({ page, entry: entry(name), config }), redOn(name, 'header-on-top'));
      });

    test.describe('with motion on, on a phone', () => {
      test.use({ viewport: PHONE });
      test('reveals-arrived', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await open(page, name);
        await expectRed('reveals-arrived', name, await revealsArrived({ page, entry: entry(name), config }), redOn(name, 'reveals-arrived'));
      });
      test('first-paint-solid', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.addInitScript(watchFirstPaint, '#lead');
        await open(page, name);
        const findings = await firstPaintSolid('#lead')({ page, entry: entry(name), config });
        await expectRed('first-paint-solid', name, findings, redOn(name, 'first-paint-solid'));
      });
      test('cls', async ({ page }) => {
        await page.addInitScript(watchLayoutShift);
        await open(page, name);
        await expectRed('cls', name, await cls({ page, entry: entry(name), config }), redOn(name, 'cls'));
      });
      test('settles', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await open(page, name);
        await expectRed('settles', name, await settles({ page, entry: entry(name), config }), redOn(name, 'settles'));
      });
    });
  });
}
