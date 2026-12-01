/**
 * Close target lock: an icon-only close button is a target, not its icon.
 *
 * The X in the corner of a dialog or sheet was the 16px icon and nothing
 * more, under the 24px floor of WCAG 2.2 SC 2.5.8, so a thumb that missed it
 * landed on the page behind. The drawer's X was already a 44px box (SC 2.5.5,
 * the size Apple and Material ask for on touch screens).
 *
 * Every `<X.Close>` in shipped code that sets its own classes must declare a
 * box of at least 24px (`size-6` up to `size-11`, or the `size-target`
 * token). One pinned to a corner (`absolute`) is the main way out of an
 * overlay on a phone, so it must be `size-11`.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return name.endsWith('.tsx') && !/\.(stories|test)\./.test(name) ? [path] : [];
  });

const FILES = walk(SRC);

/** The opening tag of every `<Something.Close …>` that sets a className. */
const closeTags = (code: string): string[] =>
  [...code.matchAll(/<\w+\.Close\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => /\bclassName=/.test(tag));

const tokens = (tag: string): Set<string> => new Set(tag.split(/[\s'"`{}(),]+/));

const SIZED = /^size-(?:6|7|8|9|10|11|target)$/;

/** Why a close tag falls short, or null when it does not. */
const shortfall = (tag: string): string | null => {
  const t = tokens(tag);
  if (t.has('absolute')) {
    return t.has('size-11') ? null : 'a corner close needs size-11 (44px)';
  }
  return [...t].some((x) => SIZED.test(x))
    ? null
    : 'needs a 24px box at least (size-6, size-target)';
};

describe('close buttons are targets, not icons', () => {
  it('reads real files and finds the closes it guards', () => {
    expect(FILES.length).toBeGreaterThan(100);
    const found = FILES.flatMap((f) => closeTags(readFileSync(f, 'utf8')));
    expect(found.length).toBeGreaterThanOrEqual(4);
  });

  it('knows a short close from a sized one', () => {
    expect(shortfall('<B.Close className="absolute top-4 end-4 rounded-xs">')).toMatch(
      /size-11/,
    );
    expect(shortfall('<B.Close className="absolute top-1 end-1 size-11">')).toBeNull();
    expect(shortfall("<B.Close className={cn('ms-auto size-6', className)}>")).toBeNull();
    expect(shortfall('<B.Close className="rounded-sm p-1">')).toMatch(/24px/);
    expect(closeTags('<B.Close data-slot="x" {...props} />')).toEqual([]);
  });

  it('every close that sets its classes is at least 24px, 44px in a corner', () => {
    const bad = FILES.flatMap((file) =>
      closeTags(readFileSync(file, 'utf8')).flatMap((tag) => {
        const why = shortfall(tag);
        return why ? [`${relative(SRC, file)}: ${why}`] : [];
      }),
    );
    expect(bad).toEqual([]);
  });
});
