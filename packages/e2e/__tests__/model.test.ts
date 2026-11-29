import { describe, expect, it } from 'vitest';
import {
  CHECK_IDS,
  CONDITIONS,
  DEFAULT_NOW,
  FIXES,
  coverageGap,
  finding,
  fixMessage,
  frameDiff,
  isStray,
  judge,
  ratchetVerdict,
  resolveConfig,
  resultId,
  scriptProblems,
  scriptRuns,
  stampProblem,
  unknownKnown,
  withStorage,
  type PageEntry,
} from '../src/model.js';

const page = (name: string, extra: Partial<PageEntry> = {}): PageEntry => ({ name, path: `/${name}/`, route: `/${name}`, ...extra });

describe('scriptRuns', () => {
  it('finds a Hebrew run and an Arabic run, each with its language and direction', () => {
    expect(scriptRuns('hello שלום עולם and مرحبا')).toEqual([
      { text: 'שלום עולם', lang: 'he', dir: 'rtl' },
      { text: 'مرحبا', lang: 'ar', dir: 'rtl' },
    ]);
  });
  it('keeps digits and punctuation inside a run and leaves them out at its edges', () => {
    expect(scriptRuns('(שלום, 2026! עולם).')).toEqual([{ text: 'שלום, 2026! עולם', lang: 'he', dir: 'rtl' }]);
  });
  it('splits a mixed run where the script changes, in reading order', () => {
    expect(scriptRuns('مرحبا שלום').map((r) => r.lang)).toEqual(['ar', 'he']);
  });
  it('finds nothing in Latin text, digits or an empty string', () => {
    expect(scriptRuns('Hello, world 2026')).toEqual([]);
    expect(scriptRuns('')).toEqual([]);
  });
  it('takes an extra script from the config', () => {
    const thai = [{ range: /[฀-๿]/, lang: 'th', dir: 'ltr' as const }];
    expect(scriptRuns('สวัสดี ครับ', thai)).toEqual([{ text: 'สวัสดี ครับ', lang: 'th', dir: 'ltr' }]);
    expect(scriptRuns('שלום', thai)).toEqual([]);
  });
});

describe('scriptProblems', () => {
  it('passes a run with its language and direction, and any language that starts with it', () => {
    expect(scriptProblems([{ text: 'שלום', lang: 'he', dir: 'rtl' }, { text: 'שלום', lang: 'he-IL', dir: 'rtl' }])).toEqual([]);
  });
  it('names a run with no language, and one that reads the wrong way', () => {
    expect(scriptProblems([{ text: 'שלום', lang: '', dir: 'rtl' }, { text: 'שלום', lang: 'he', dir: 'ltr' }])).toEqual([
      '"שלום" lang=none dir=rtl',
      '"שלום" lang=he dir=ltr',
    ]);
  });
  it('cuts a long run to 24 characters', () => {
    const [m] = scriptProblems([{ text: 'א'.repeat(40), lang: 'en', dir: 'ltr' }]);
    expect(m).toBe(`"${'א'.repeat(24)}" lang=en dir=ltr`);
  });
  it('ignores text with no marked script', () => {
    expect(scriptProblems([{ text: 'plain', lang: '', dir: 'ltr' }])).toEqual([]);
  });
});

describe('frameDiff', () => {
  const a = Buffer.from([1, 2, 3]);
  it('is empty when every frame is like the one before', () => {
    expect(frameDiff([a, Buffer.from(a), Buffer.from(a)])).toEqual([]);
  });
  it('names the frame that differs, counting from the second as 1', () => {
    expect(frameDiff([a, a, a, Buffer.from([1, 2, 4]), Buffer.from([1, 2, 4])])).toEqual([3]);
  });
  it('names a frame of another size, and every change back and forth', () => {
    expect(frameDiff([a, Buffer.from([1, 2]), a])).toEqual([1, 2]);
  });
  it('has nothing to compare with one frame or none', () => {
    expect(frameDiff([a])).toEqual([]);
    expect(frameDiff([])).toEqual([]);
  });
});

describe('coverageGap', () => {
  it('lets one entry cover a [param] route', () => {
    expect(coverageGap(['/answers/[id]'], [page('a', { route: '/answers/[id]' }), page('b', { route: '/answers/[id]' })])).toEqual([]);
  });
  it('names the routes that no entry opens, sorted and once', () => {
    expect(coverageGap(['/z', '/a', '/a', '/_not-found'], [page('x', { route: '/z' })])).toEqual(['/_not-found', '/a']);
  });
  it('does not mind entries that have no route in the directory', () => {
    expect(coverageGap(['/a'], [page('a', { route: '/a' }), page('ghost', { route: '/ghost' })])).toEqual([]);
  });
});

describe('ratchetVerdict', () => {
  const known = ['axe home dark-390'];
  it('maps the four cases', () => {
    expect(ratchetVerdict(known, 'axe home dark-390', 'fail')).toBe('expected');
    expect(ratchetVerdict(known, 'axe home dark-390', 'pass')).toBe('fail-delete');
    expect(ratchetVerdict(known, 'axe home light-1440', 'fail')).toBe('fail');
    expect(ratchetVerdict(known, 'axe home light-1440', 'pass')).toBe('ok');
  });
});

describe('unknownKnown and resultId', () => {
  it('names the listed ids no check produces', () => {
    expect(unknownKnown(['a', 'b'], ['a'])).toEqual(['b']);
  });
  it('joins what is given: a page-level result has no condition', () => {
    expect(resultId('axe', 'home', 'dark-390')).toBe('axe home dark-390');
    expect(resultId('structure', 'home')).toBe('structure home');
    expect(resultId('route-coverage', '')).toBe('route-coverage');
  });
});

describe('stampProblem', () => {
  const expected = { A: '1', B: '2' };
  it('says there is no stamp', () => expect(stampProblem(null, expected)).toMatch(/no build stamp/));
  it('says the stamp is not JSON', () => expect(stampProblem('{', expected)).toMatch(/not valid JSON/));
  it('treats a stamp that is not an object as every key wrong', () => expect(stampProblem('null', expected)).toMatch(/A, B/));
  it('names the one key with another value', () => {
    expect(stampProblem('{"A":"1","B":"x"}', expected)).toBe('the build was made with other values for B');
  });
  it('names a key the stamp lacks, and ignores keys the checks do not need', () => {
    expect(stampProblem('{"A":"1","C":"3"}', expected)).toMatch(/for B$/);
    expect(stampProblem('{"A":"1","B":"2","C":"3"}', expected)).toBeNull();
  });
});

describe('fixMessage and finding', () => {
  it('says where, what was measured and the fix', () => {
    expect(fixMessage(finding('reflow', 'home', 'dark-390', 'the page scrolls sideways by 12px'))).toBe(
      `reflow failed on home at dark-390: the page scrolls sideways by 12px\nfix: ${FIXES.reflow}`,
    );
  });
  it('leaves the condition out of a check that has none, and takes a closer fix', () => {
    expect(fixMessage(finding('structure', 'home', undefined, '2 h1', 'drop one'))).toBe('structure failed on home: 2 h1\nfix: drop one');
  });
  it('refuses a finding with no measured value', () => {
    expect(() => fixMessage(finding('axe', 'home', undefined, '  '))).toThrow(/no measured value/);
  });
  it('has a fix for every check', () => {
    for (const id of CHECK_IDS) expect(FIXES[id].length).toBeGreaterThan(10);
  });
});

describe('judge', () => {
  const red = finding('axe', 'home', 'dark-390', 'color-contrast');
  it('is silent when everything passes', () => {
    expect(judge([], [{ id: 'axe home dark-390', findings: [] }])).toEqual({ problems: [], expected: [] });
  });
  it('is red for an unlisted failure, with every finding printed', () => {
    const { problems } = judge([], [{ id: 'axe home dark-390', findings: [red, red] }]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('fix:');
  });
  it('expects a listed failure, and is red for a listed pass', () => {
    const known = ['axe home dark-390', 'axe home light-1440'];
    const out = judge(known, [
      { id: 'axe home dark-390', findings: [red] },
      { id: 'axe home light-1440', findings: [] },
    ]);
    expect(out.expected).toEqual(['axe home dark-390']);
    expect(out.problems).toEqual(['"axe home light-1440" is listed as a known failure and now passes: delete the line from the known-failures file']);
  });
});

describe('isStray', () => {
  it('lets the app and the listed hosts through, and aborts every other web host', () => {
    const own = ['127.0.0.1', 'api.example'];
    expect(isStray('http://127.0.0.1:4174/a', own)).toBe(false);
    expect(isStray('https://api.example/x', own)).toBe(false);
    expect(isStray('https://tracker.example/p.gif', own)).toBe(true);
  });
  it('does not call a data or blob address a request to a host', () => {
    expect(isStray('data:text/plain,hi', [])).toBe(false);
    expect(isStray('blob:http://127.0.0.1/abc', [])).toBe(false);
  });
});

describe('withStorage and the default conditions', () => {
  it('fills in the storage of the named conditions only', () => {
    const out = withStorage(CONDITIONS, { 'text-150-390': { k: 'v' } });
    expect(out.find((c) => c.name === 'text-150-390')?.storage).toEqual({ k: 'v' });
    expect(out.find((c) => c.name === 'contrast-more-390')?.storage).toEqual({});
    expect(out.find((c) => c.name === 'light-1440')).toBe(CONDITIONS[0]);
  });
  it('has the six conditions, with unique names and AAA contrast under high contrast', () => {
    expect(CONDITIONS.map((c) => c.name)).toEqual(['light-1440', 'dark-390', 'zoom-200', 'reflow-320', 'text-150-390', 'contrast-more-390']);
    expect(CONDITIONS.find((c) => c.name === 'contrast-more-390')?.axeRules).toEqual(['color-contrast-enhanced']);
    expect(CONDITIONS.find((c) => c.name === 'reflow-320')?.viewport.width).toBe(320);
  });
});

describe('resolveConfig', () => {
  const reading = withStorage(CONDITIONS, { 'text-150-390': { a: '1' }, 'contrast-more-390': { b: '1' } });
  it('fills every default', () => {
    const { config, problems } = resolveConfig({ pages: [page('home')], conditions: reading });
    expect(problems).toEqual([]);
    expect(config).toMatchObject({
      clsLimit: 0.01,
      clsPages: ['home'],
      settle: { pages: [], frames: 5, cpuRate: 4 },
      known: 'e2e/known.json',
      hosts: [],
      firstPaint: [],
      selectors: { header: '[data-slot="topbar"]', reveal: '[data-slot="reveal"]', main: 'main#main' },
    });
    expect(config.now).toBe(new Date(DEFAULT_NOW).toISOString());
    expect(config.scripts.map((s) => s.lang)).toEqual(['he', 'ar']);
  });
  it('takes what the app gives, and overrides one selector at a time', () => {
    const { config } = resolveConfig({
      pages: [page('home')],
      conditions: reading,
      clsLimit: 0.1,
      clsPages: ['home'],
      settle: { pages: ['home'], frames: 3, cpuRate: 2 },
      known: 'k.json',
      hosts: ['h.example'],
      now: new Date('2027-01-02T03:04:05Z'),
      selectors: { header: 'header' },
      scripts: [],
      firstPaint: [{ page: 'home', selector: 'h1' }],
    });
    expect(config).toMatchObject({ clsLimit: 0.1, settle: { frames: 3, cpuRate: 2 }, known: 'k.json', hosts: ['h.example'], scripts: [] });
    expect(config.selectors).toEqual({ header: 'header', reveal: '[data-slot="reveal"]', main: 'main#main' });
    expect(config.now).toBe('2027-01-02T03:04:05.000Z');
  });
  it('refuses the default conditions: they save no reader choices until the app gives its keys', () => {
    const { problems } = resolveConfig({ pages: [page('home')] });
    expect(problems).toEqual([
      "condition text-150-390 saves no reader choices: give it the app's storage keys (withStorage) or drop it",
      "condition contrast-more-390 saves no reader choices: give it the app's storage keys (withStorage) or drop it",
    ]);
  });
  it('names every other mistake', () => {
    const { problems } = resolveConfig({
      pages: [page('a'), page('a'), page('has space'), page('b', { skip: { axe: ' ' } })],
      conditions: [
        { name: 'x', viewport: { width: 0, height: 10 } },
        { name: 'x', viewport: { width: 10, height: 10 } },
      ],
      settle: { pages: ['nope'] },
      clsPages: ['nada'],
      firstPaint: [{ page: 'zip', selector: 'h1' }],
    });
    expect(problems).toEqual([
      'two pages are called "a"',
      'the page name "has space" has a space: a known-failure id is split on spaces',
      'b skips axe with no reason',
      'two conditions are called "x"',
      'condition x has an empty viewport',
      'settle.pages names "nope", which is not a page',
      'clsPages names "nada", which is not a page',
      'firstPaint names "zip", which is not a page',
    ]);
  });
  it('lets a page skip a check when it says why', () => {
    expect(resolveConfig({ pages: [page('a', { skip: { cls: 'a carousel' } })], conditions: reading }).problems).toEqual([]);
  });
});
