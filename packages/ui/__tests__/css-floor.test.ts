/**
 * CSS floor lock.
 *
 * WHY THIS LOCK EXISTS
 * --------------------
 * `/.browserslistrc` is the browser floor. Tailwind v4's lightningcss lowers what it can
 * (nesting, `color-mix`, logical properties), but it cannot lower a feature that has no
 * older spelling: `@starting-style`, `field-sizing`, `:has()`, anchor positioning. Such a
 * feature on a floor browser is silently dropped or, worse, invalidates the whole rule.
 *
 * So a style file may use one of those only inside an `@supports` block, where a browser
 * without it skips the block and keeps the rule's baseline. `text-wrap: balance` in
 * `page/preflight.css` is the model: the heading still wraps, just less evenly.
 *
 * Features with a caniuse-lite id are looked up there; the rest carry the first version
 * that ships them in `since` (MDN compat data), because caniuse-lite has no entry.
 */

import { readdirSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';

import browserslist from 'browserslist';
import postcss, { type AtRule, type ChildNode } from 'postcss';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../../..');
const STYLES = resolve(__dirname, '../styles');

type Feature = {
  name: string;
  /** What to look for: a declaration property, an at-rule name, or text in a selector. */
  prop?: string;
  /** With `prop`: only this value counts (`text-wrap: pretty` has no caniuse id). */
  value?: string;
  atrule?: string;
  selector?: RegExp;
  /** caniuse-lite feature id. */
  caniuse?: string;
  /** First version per browser, when caniuse-lite has no entry. `null` means not shipped. */
  since?: Record<string, number | null>;
};

const FEATURES: Feature[] = [
  { name: '@starting-style', atrule: 'starting-style', since: { chrome: 117, safari: 17.5, firefox: 129 } },
  { name: 'field-sizing', prop: 'field-sizing', since: { chrome: 123, safari: 26.2, firefox: null } },
  { name: 'interpolate-size', prop: 'interpolate-size', since: { chrome: 129, safari: 26.2, firefox: null } },
  { name: 'transition-behavior', prop: 'transition-behavior', since: { chrome: 117, safari: 17.4, firefox: 129 } },
  { name: 'text-wrap: balance', prop: 'text-wrap', value: 'balance', caniuse: 'css-text-wrap-balance' },
  { name: 'anchor-name', prop: 'anchor-name', caniuse: 'css-anchor-positioning' },
  { name: 'position-anchor', prop: 'position-anchor', caniuse: 'css-anchor-positioning' },
  { name: '@scope', atrule: 'scope', caniuse: 'css-cascade-scope' },
  { name: 'content-visibility', prop: 'content-visibility', caniuse: 'css-content-visibility' },
  { name: ':has()', selector: /:has\(/, caniuse: 'css-has' },
];

const floor = browserslist(undefined, { path: ROOT });

/** True when every browser on the floor supports the feature. */
const floorHas = (f: Feature): boolean => {
  if (f.caniuse) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { feature } = require('caniuse-lite');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const stats = feature(require(`caniuse-lite/data/features/${f.caniuse}`));
    return floor.every((q) => {
      const [name, version] = q.split(' ');
      const cell = stats[name]?.[version] ?? stats[name]?.[version.split('-')[0]];
      return typeof cell === 'string' && cell.startsWith('y');
    });
  }
  const key: Record<string, string> = { chrome: 'chrome', edge: 'chrome', safari: 'safari', ios_saf: 'safari', firefox: 'firefox' };
  return floor.every((q) => {
    const [name, version] = q.split(' ');
    const engine = key[name];
    if (!engine) return true; // samsung follows Chromium; the others are named above
    const since = f.since?.[engine];
    return since != null && parseFloat(version) >= since;
  });
};

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.css') ? [join(dir, e.name)] : [],
  );

const insideSupports = (node: ChildNode) => {
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent as typeof p) {
    if (p.type === 'atrule' && (p as AtRule).name === 'supports') return true;
  }
  return false;
};

/** `file: feature` for every use of a feature the floor lacks, outside `@supports`. */
export const violations = (css: string, file: string): string[] => {
  const lacking = FEATURES.filter((f) => !floorHas(f));
  const out: string[] = [];
  postcss.parse(css.replace(/\/\*[\s\S]*?\*\//g, '')).walk((node) => {
    for (const f of lacking) {
      const hit =
        (f.prop && node.type === 'decl' && node.prop === f.prop && (!f.value || node.value === f.value)) ||
        (f.atrule && node.type === 'atrule' && node.name === f.atrule) ||
        (f.selector && node.type === 'rule' && f.selector.test(node.selector));
      if (hit && !insideSupports(node)) out.push(`${file}: ${f.name}`);
    }
  });
  return [...new Set(out)];
};

/** Shrink-only: `file: feature` -> why it is allowed. Fix the CSS, then delete the entry. */
const KNOWN: Record<string, string> = {};

describe('CSS floor lock', () => {
  const found = files(STYLES).flatMap((f) => violations(readFileSync(f, 'utf8'), relative(STYLES, f)));

  it('uses no feature the browser floor lacks outside @supports', () => {
    expect(found.filter((v) => !(v in KNOWN))).toEqual([]);
  });

  it('keeps KNOWN shrink-only: every entry still violates', () => {
    expect(Object.keys(KNOWN).filter((k) => !found.includes(k))).toEqual([]);
  });

  it('sees a feature the floor lacks (the check can fail)', () => {
    expect(violations('@starting-style { .x { opacity: 0 } }', 'x.css')).toEqual(['x.css: @starting-style']);
    expect(violations('@supports (x: y) { @starting-style { .x { opacity: 0 } } }', 'x.css')).toEqual([]);
  });
});
