/**
 * Spoken label lock: every word a shipped component says to a screen reader
 * can be translated.
 *
 * The corner X of a dialog, sheet and drawer said "Close", the combobox X
 * "Clear", the pagination gap "More pages", in a `sr-only` span with no prop
 * in front of it. A Hebrew or Arabic page could translate everything it
 * wrote and still have its overlays announce English, and the only way out
 * was `showCloseButton={false}` plus a hand-made X that lost the 44px target.
 *
 * In every shipped component, the text of a `sr-only` element may not start
 * with a literal word: it comes from a prop with an English default.
 * Patterns joined once the Topbar's "(opens in a new tab)", the last one
 * there, became a prop (audit row 17). Every other folder joined once
 * MetricTable's "Trend", "No data" and selection hint moved into `labels`
 * (audit row 18): a folder left out is where the next one hides.
 *
 * The same holds for words in attributes (audit row 19): a literal
 * `aria-label`, `title`, `placeholder` or `alt` names landmarks, groups and
 * fields, and a template's sidebar still said "Section navigation" on a page
 * that translated the rest. One is allowed only on an element that spreads
 * the consumer's props after it (`{...props}`), because the consumer's own
 * `aria-label` then wins; anywhere else the word comes from a prop.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');
/** Every folder of shipped components, read from disk so a new one is covered. */
const DIRS = readdirSync(SRC, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(SRC, entry.name));

const FILES = DIRS.flatMap((dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith('.tsx') && !/\.(stories|test)\./.test(name))
    .map((name) => join(dir, name)),
);

/** Code lines only: JSDoc and line comments describe markup, they do not ship it. */
const code = (text: string): string =>
  text
    .split('\n')
    .filter((line) => !/^\s*(\*|\/\*|\/\/)/.test(line))
    .join('\n');

/** The literal words at the start of each `sr-only` element's text. */
export const literalSpoken = (text: string): string[] =>
  [...code(text).matchAll(/className="[^"]*\bsr-only\b[^"]*"[^>]*>([^{<]*)/g)]
    .map((m) => m[1]!.trim())
    .filter((words) => /\p{L}/u.test(words));

const SPOKEN_ATTRIBUTE =
  /\b(aria-label|title|placeholder|alt)=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\})/g;

/**
 * Literal words in spoken attributes that the consumer cannot override: the
 * rest of the opening tag (to its `>` on its own line, or the end of a
 * one-line tag) has no `{...spread}` after the attribute.
 */
export const literalAttributes = (text: string): string[] => {
  const source = code(text);
  return [...source.matchAll(SPOKEN_ATTRIBUTE)].flatMap((m) => {
    const words = (m[2] ?? m[3] ?? m[4]!).replace(/\$\{[^}]*\}/g, '').trim();
    if (!/^\p{L}/u.test(words)) return [];
    const after = source.slice(m.index! + m[0].length);
    const end = after.search(/\n\s*\/?>|>[^\n]*$/m);
    const rest = after.slice(0, end === -1 ? undefined : end);
    return rest.includes('{...') ? [] : [`${m[1]}="${words}"`];
  });
};

/**
 * Files still carrying literal attribute words, each with the audit row that
 * owns it. This list only shrinks: delete an entry when its row closes.
 */
const KNOWN_ATTRIBUTES: Record<string, string[]> = {
  // Row 20: DataTable's selection names, sort sentences and empty text.
  'patterns/data-table.tsx': [
    'aria-label="Select all  rows on this page"',
    'aria-label="Select"',
  ],
};

describe('spoken labels in shipped components are props', () => {
  it('reads real files and finds sr-only text to guard', () => {
    expect(DIRS.map((dir) => dir.slice(SRC.length + 1))).toEqual(
      expect.arrayContaining(['primitives', 'patterns', 'charts', 'games', 'templates']),
    );
    expect(FILES.length).toBeGreaterThan(200);
    const all = FILES.map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(all.match(/\bsr-only\b/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
  });

  it('knows a literal word from a prop', () => {
    expect(literalSpoken('<span className="sr-only">Close</span>')).toEqual(['Close']);
    expect(literalSpoken('<span className="sr-only">Section {n}:</span>')).toEqual([
      'Section',
    ]);
    expect(literalSpoken('<span className="sr-only">{closeLabel}</span>')).toEqual([]);
    expect(literalSpoken('<span className="sr-only">, {label}</span>')).toEqual([]);
    expect(literalSpoken(' * <span className="sr-only">Close</span>')).toEqual([]);
  });

  it('knows an overridable attribute from a fixed one', () => {
    expect(literalAttributes('<nav\n  aria-label="Sections"\n  className="x"\n>')).toEqual([
      'aria-label="Sections"',
    ]);
    expect(literalAttributes('<div\n  aria-label="Loading…"\n  {...props}\n>')).toEqual([]);
    expect(literalAttributes('<svg aria-label={`${lane} items`} role="group">')).toEqual([
      'aria-label="items"',
    ]);
    expect(literalAttributes('<span title={labels.views}>')).toEqual([]);
    expect(literalAttributes('<input placeholder="you@example.com" />')).toEqual([
      'placeholder="you@example.com"',
    ]);
  });

  it('no attribute names a landmark, group or field in fixed words', () => {
    const offenders: Record<string, string[]> = {};
    for (const file of FILES) {
      const found = literalAttributes(readFileSync(file, 'utf8'));
      if (found.length) offenders[file.slice(SRC.length + 1)] = found;
    }
    expect(
      offenders,
      'Move each word into a prop with an English default (navLabel, labels), or spread the props after it',
    ).toEqual(KNOWN_ATTRIBUTES);
  });

  it('no shipped component speaks a word its consumer cannot translate', () => {
    const offenders = FILES.flatMap((file) =>
      literalSpoken(readFileSync(file, 'utf8')).map(
        (words) => `${file.slice(SRC.length + 1)}: "${words}"`,
      ),
    );
    expect(
      offenders,
      'Move each word into a prop with an English default (closeLabel, label), and render the prop',
    ).toEqual([]);
  });
});
