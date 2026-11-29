/**
 * The decisions of the page checks, with no browser, no file system and no clock: which text run
 * needs which language mark, whether two screenshots are alike, which routes no page entry covers,
 * what a known failure means, what is wrong with a build stamp, and the sentence a failure prints.
 *
 * Everything that can be decided from values lives here, so it is held at 100% and so a consumer's
 * tooling (a storybook job, a report) can import it without loading Playwright.
 */

export type CheckId =
  | 'structure'
  | 'axe'
  | 'reflow'
  | 'script-direction'
  | 'header-on-top'
  | 'reveals-arrived'
  | 'settles'
  | 'cls'
  | 'first-paint-solid'
  | 'route-coverage'
  | 'stray-requests'
  | 'console-errors'
  | 'build-stamp';

export interface Condition {
  /** `light-1440`, `dark-390`, ... Part of every test title and every known-failure id. */
  name: string;
  viewport: { width: number; height: number };
  colorScheme?: 'light' | 'dark';
  /** Browser zoom: CSS pixels shrink, device pixels stay. */
  deviceScaleFactor?: number;
  reducedMotion?: 'reduce' | 'no-preference';
  /** The reader's saved choices, written to localStorage before the first script runs. */
  storage?: Record<string, string>;
  /** Extra axe rules for this condition (`color-contrast-enhanced` for high contrast). */
  axeRules?: string[];
}

export interface PageEntry {
  /** Test titles and known-failure ids. No spaces: an id is `<check> <page> <condition>`. */
  name: string;
  /** What the browser opens, `/daily/practice/`. */
  path: string;
  /** The route it comes from: `/daily/practice`, `/answers/[id]`, `/_not-found`. */
  route: string;
  /** Default 200; 404 for the not-found page. */
  status?: number;
  /** Where the page sends a reader when signed out; the checks assert it. */
  redirectsTo?: RegExp;
  /** Console errors this page is expected to log (the 404 page logs its own 404). */
  expectConsole?: string[];
  /** For the app's own pixel project; the kit never takes a screenshot to compare. */
  visual?: boolean;
  /** Checks this page is excused from, by id, each with the reason. */
  skip?: Partial<Record<CheckId, string>>;
}

export interface ScriptRule {
  /** One character of the script, as a character class: `/[֐-׿]/`. */
  range: RegExp;
  lang: string;
  dir: 'rtl' | 'ltr';
}

export interface Selectors {
  header: string;
  reveal: string;
  main: string;
}

export interface PageChecksConfig {
  pages: readonly PageEntry[];
  /** Default: `CONDITIONS`. */
  conditions?: readonly Condition[];
  /** Where the routes live, to prove every one is listed. Omit to skip `route-coverage`. */
  routes?: { dir: string; adapter: 'nextApp' | ((file: string) => string[]) };
  /** Scripts that must carry `lang` and `dir`. Default: Hebrew and Arabic, right to left. */
  scripts?: readonly ScriptRule[];
  /** Default: Interlace's `data-slot` values and `main#main`. */
  selectors?: Partial<Selectors>;
  /** Pages whose largest content must be solid at first paint, by selector. */
  firstPaint?: readonly { page: string; selector: string }[];
  /** Layout-shift limit. @default 0.01 */
  clsLimit?: number;
  /** Pages the `cls` check opens, by name. @default every page */
  clsPages?: readonly string[];
  /** `settles` runs only on the pages named here. */
  settle?: { pages?: readonly string[]; frames?: number; cpuRate?: number };
  /** File of known failures. @default 'e2e/known.json' */
  known?: string;
  /** Hosts a page may talk to besides the app's own. Everything else is aborted and recorded. */
  hosts?: readonly string[];
  /** The fixed day every test runs on. @default '2026-12-01T10:00:00-05:00' */
  now?: Date | string;
}

export interface Finding {
  check: CheckId;
  page: string;
  /** Absent for a check that runs once per page. */
  condition?: string;
  /** What was measured, in words a person can act on. */
  measured: string;
  fix: string;
}

export const CHECK_IDS: readonly CheckId[] = [
  'structure',
  'axe',
  'reflow',
  'script-direction',
  'header-on-top',
  'reveals-arrived',
  'settles',
  'cls',
  'first-paint-solid',
  'route-coverage',
  'stray-requests',
  'console-errors',
  'build-stamp',
];

/** The smallest fix for each check, printed under every failure of it. */
export const FIXES: Readonly<Record<CheckId, string>> = {
  structure:
    'give the page one h1, a title, one main landmark, and make a skip link its first Tab stop',
  axe: 'fix each rule listed, or list the failure in the known-failures file until it is fixed',
  reflow: 'let the widest element wrap or shrink (min-width: 0, overflow-wrap, flex-wrap)',
  'script-direction': 'wrap the run in an element with the right lang and dir (lang="he" dir="rtl")',
  'header-on-top': 'give the header a higher stacking layer than whatever paints over it',
  'reveals-arrived':
    'make the reveal finish on its own (observe the element, or skip the reveal under scroll)',
  settles:
    'draw the element once: remove the animation or the rounding that repaints it at another level',
  cls: 'reserve the room of what arrives late (a fixed height, an aspect ratio, a placeholder)',
  'first-paint-solid':
    'paint the largest content at full strength: no entry fade, no animation, on the first frame',
  'route-coverage': 'add the route to the page list, with the page entry that opens it',
  'stray-requests': 'remove the request, or list its host in `hosts` if the page may talk to it',
  'console-errors': 'fix the error, or name it in the page entry `expectConsole` if it is expected',
  'build-stamp': 'build the site the way the checks need it, then run them again',
};

export const PHONE = { width: 390, height: 844 };
export const TABLET = { width: 820, height: 1180 };
export const DESKTOP = { width: 1440, height: 900 };

/**
 * How real readers arrive. `text-150-390` and `contrast-more-390` save the reader's choices under
 * keys that are the app's own, so their `storage` is empty here and `withStorage` fills it in; an
 * empty one is a configuration error, not a quiet default.
 */
export const CONDITIONS: readonly Condition[] = [
  { name: 'light-1440', viewport: DESKTOP, colorScheme: 'light' },
  { name: 'dark-390', viewport: PHONE, colorScheme: 'dark' },
  // 200% browser zoom on a 1280px window.
  { name: 'zoom-200', viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 },
  // 400% zoom on 1280px: WCAG 1.4.10 reflow, no sideways scrolling at 320 CSS pixels.
  { name: 'reflow-320', viewport: { width: 320, height: 256 } },
  { name: 'text-150-390', viewport: PHONE, storage: {} },
  {
    name: 'contrast-more-390',
    viewport: PHONE,
    storage: {},
    // The opt-in high-contrast setting promises AAA contrast.
    axeRules: ['color-contrast-enhanced'],
  },
];

export const SCRIPTS: readonly ScriptRule[] = [
  { range: /[֐-׿]/, lang: 'he', dir: 'rtl' },
  { range: /[؀-ۿ]/, lang: 'ar', dir: 'rtl' },
];

export const SELECTORS: Selectors = {
  header: '[data-slot="topbar"]',
  reveal: '[data-slot="reveal"]',
  main: 'main#main',
};

export const DEFAULT_NOW = '2026-12-01T10:00:00-05:00';

/** `withStorage(CONDITIONS, { 'text-150-390': { 'my-text-size': '2xl' } })`. */
export function withStorage(
  conditions: readonly Condition[],
  storage: Record<string, Record<string, string>>,
): Condition[] {
  return conditions.map((c) => (c.name in storage ? { ...c, storage: storage[c.name] } : c));
}

export interface ScriptRun {
  text: string;
  lang: string;
  dir: 'rtl' | 'ltr';
}

/**
 * The runs of `text` that need a language mark: a run is characters of one script, with the spaces,
 * digits and punctuation between them. Digits and punctuation at an edge belong to the sentence
 * around the run, not to it.
 */
export function scriptRuns(text: string, scripts: readonly ScriptRule[] = SCRIPTS): ScriptRun[] {
  const found: (ScriptRun & { at: number })[] = [];
  for (const s of scripts) {
    const ch = s.range.source;
    const run = new RegExp(`${ch}(?:[\\s\\p{P}\\d]*${ch})*`, 'gu');
    for (const m of text.matchAll(run))
      found.push({ at: m.index as number, text: m[0], lang: s.lang, dir: s.dir });
  }
  return found.sort((a, b) => a.at - b.at).map(({ at: _at, ...run }) => run);
}

export interface Seen {
  text: string;
  /** The nearest `lang` attribute, or ''. */
  lang: string;
  /** The computed direction. */
  dir: string;
}

/** The runs, among what the browser saw, that lack the language or the direction their script needs. */
export function scriptProblems(seen: readonly Seen[], scripts: readonly ScriptRule[] = SCRIPTS): string[] {
  const out: string[] = [];
  for (const s of seen)
    for (const run of scriptRuns(s.text, scripts))
      if (!s.lang.startsWith(run.lang) || s.dir !== run.dir)
        out.push(`"${run.text.slice(0, 24)}" lang=${s.lang || 'none'} dir=${s.dir}`);
  return out;
}

/**
 * The frames that differ from the one before. Index 1 is the second frame: a ready page gives `[]`.
 * Frames are compared byte for byte, by anything with an `equals`-like shape.
 */
export function frameDiff(frames: readonly Uint8Array[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1] as Uint8Array;
    const b = frames[i] as Uint8Array;
    if (a.length !== b.length || a.some((v, j) => v !== b[j])) out.push(i);
  }
  return out;
}

/** The routes no page entry opens, sorted. A `[param]` route is covered by one entry. */
export function coverageGap(routes: readonly string[], pages: readonly Pick<PageEntry, 'route'>[]): string[] {
  const listed = new Set(pages.map((p) => p.route));
  return [...new Set(routes)].filter((r) => !listed.has(r)).sort();
}

/** The id a result is known by: `axe home dark-390`, `header-on-top home 390`, `route-coverage`. */
export function resultId(check: CheckId, page?: string, condition?: string): string {
  return [check, page, condition].filter(Boolean).join(' ');
}

export type Verdict = 'ok' | 'expected' | 'fail' | 'fail-delete';

/** A listed failure must fail, an unlisted one must not: the list only shrinks. */
export function ratchetVerdict(known: readonly string[], id: string, outcome: 'pass' | 'fail'): Verdict {
  const listed = known.includes(id);
  if (outcome === 'fail') return listed ? 'expected' : 'fail';
  return listed ? 'fail-delete' : 'ok';
}

/** Entries of the known-failures file that no check of this run could ever produce. */
export function unknownKnown(known: readonly string[], ids: readonly string[]): string[] {
  const real = new Set(ids);
  return known.filter((k) => !real.has(k));
}

/** The reason a build stamp is not the one the checks need, or null. `raw` is the file, or null. */
export function stampProblem(raw: string | null, expected: Record<string, string>): string | null {
  if (raw === null) return 'there is no build stamp: the build was not made for the checks';
  let stamped: Record<string, unknown>;
  try {
    stamped = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return 'the build stamp is not valid JSON';
  }
  const wrong = Object.keys(expected).filter((k) => stamped?.[k] !== expected[k]);
  return wrong.length ? `the build was made with other values for ${wrong.join(', ')}` : null;
}

/** A request is stray when it is a web request to a host that is not the app's own or listed. */
export function isStray(url: string, own: readonly string[]): boolean {
  const u = new URL(url);
  return /^https?:$/.test(u.protocol) && !own.includes(u.hostname);
}

/** The sentence a finding prints: where, what was measured, and the smallest fix. */
export function fixMessage(f: Finding): string {
  if (!f.measured.trim()) throw new Error(`a finding of ${f.check} on ${f.page} has no measured value`);
  const where = f.condition ? `${f.page} at ${f.condition}` : f.page;
  return `${f.check} failed on ${where}: ${f.measured}\nfix: ${f.fix}`;
}

/** A finding with the smallest fix of its check unless the check knows a closer one. */
export function finding(
  check: CheckId,
  page: string,
  condition: string | undefined,
  measured: string,
  fix: string = FIXES[check],
): Finding {
  return { check, page, condition, measured, fix };
}

export interface Judged {
  id: string;
  findings: readonly Finding[];
}

/** Sets each result against the known failures: what is red, and what is a known failure. */
export function judge(known: readonly string[], results: readonly Judged[]) {
  const problems: string[] = [];
  const expected: string[] = [];
  for (const r of results) {
    const verdict = ratchetVerdict(known, r.id, r.findings.length ? 'fail' : 'pass');
    if (verdict === 'expected') expected.push(r.id);
    else if (verdict === 'fail') problems.push(r.findings.map(fixMessage).join('\n'));
    else if (verdict === 'fail-delete')
      problems.push(`"${r.id}" is listed as a known failure and now passes: delete the line from the known-failures file`);
  }
  return { problems, expected };
}

export interface ResolvedConfig {
  pages: readonly PageEntry[];
  conditions: readonly Condition[];
  scripts: readonly ScriptRule[];
  selectors: Selectors;
  firstPaint: readonly { page: string; selector: string }[];
  clsLimit: number;
  clsPages: readonly string[];
  settle: { pages: readonly string[]; frames: number; cpuRate: number };
  known: string;
  hosts: readonly string[];
  now: string;
}

/** The config with every default filled in, and everything wrong with it, as sentences. */
export function resolveConfig(config: PageChecksConfig): { config: ResolvedConfig; problems: string[] } {
  const resolved: ResolvedConfig = {
    pages: config.pages,
    conditions: config.conditions ?? CONDITIONS,
    scripts: config.scripts ?? SCRIPTS,
    selectors: { ...SELECTORS, ...config.selectors },
    firstPaint: config.firstPaint ?? [],
    clsLimit: config.clsLimit ?? 0.01,
    clsPages: config.clsPages ?? config.pages.map((p) => p.name),
    settle: {
      pages: config.settle?.pages ?? [],
      frames: config.settle?.frames ?? 5,
      cpuRate: config.settle?.cpuRate ?? 4,
    },
    known: config.known ?? 'e2e/known.json',
    hosts: config.hosts ?? [],
    now: new Date(config.now ?? DEFAULT_NOW).toISOString(),
  };
  const problems: string[] = [];
  const dupes = (names: string[]) => names.filter((n, i) => names.indexOf(n) !== i);

  for (const n of dupes(config.pages.map((p) => p.name))) problems.push(`two pages are called "${n}"`);
  for (const p of config.pages) {
    if (/\s/.test(p.name)) problems.push(`the page name "${p.name}" has a space: a known-failure id is split on spaces`);
    for (const [check, reason] of Object.entries(p.skip ?? {}))
      if (!reason?.trim()) problems.push(`${p.name} skips ${check} with no reason`);
  }
  for (const n of dupes(resolved.conditions.map((c) => c.name))) problems.push(`two conditions are called "${n}"`);
  for (const c of resolved.conditions) {
    if (c.storage && Object.keys(c.storage).length === 0)
      problems.push(`condition ${c.name} saves no reader choices: give it the app's storage keys (withStorage) or drop it`);
    if (c.viewport.width <= 0 || c.viewport.height <= 0) problems.push(`condition ${c.name} has an empty viewport`);
  }
  const names = new Set(config.pages.map((p) => p.name));
  const named: [string, readonly string[]][] = [
    ['settle.pages', resolved.settle.pages],
    ['clsPages', resolved.clsPages],
    ['firstPaint', resolved.firstPaint.map((f) => f.page)],
  ];
  for (const [where, list] of named)
    for (const n of list) if (!names.has(n)) problems.push(`${where} names "${n}", which is not a page`);
  return { config: resolved, problems };
}
