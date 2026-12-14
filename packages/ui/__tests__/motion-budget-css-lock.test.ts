/**
 * CSS motion budget lock: the Tailwind side of MOTION_PHILOSOPHY's numbers.
 *
 * `motion-contract-lock` recomputes the 200ms entry ceiling from the
 * keyframes in the stylesheets, and `motion-token-lock` bans literal
 * durations. Neither reads a class string, so two overruns stayed invisible:
 *
 *   1. A stagger: `delay-*` on children. The doc caps the whole stagger
 *      window at 150ms, so no single delay may exceed it.
 *   2. An entry (`animate-in`) timed with `--duration-medium` (250ms) or
 *      `--duration-slow` (400ms): the token is fine for a state change, but
 *      an entry has the 200ms ceiling.
 *
 * Scope: one quoted string is one element's classes.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');
const DIRS = ['primitives', 'patterns'].map((dir) => join(SRC, dir));
const STYLES = resolve(__dirname, '../styles');
const ENTRY_MS = 200;
const STAGGER_MS = 150;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.tsx?$/.test(name) && !/\.stories\./.test(name) ? [path] : [];
  });

/** `--duration-*` token values, read from the stylesheet. */
const tokens = new Map(
  [...readFileSync(join(STYLES, 'structure/motion.css'), 'utf8').matchAll(/--duration-([a-z]+):\s*(\d+)ms/g)].map(
    (m) => [m[1], Number(m[2])] as const,
  ),
);

/** Entries over the ceiling on purpose, by `file: token`. Each carries its reason. */
const ALLOWED: Record<string, string> = {
  'patterns/social-sign-in.tsx: medium': 'pre-existing: 250ms entry, unreviewed against the 200ms ceiling',
  'patterns/setup-checklist.tsx: medium': 'pre-existing: 250ms zoom-in tick, unreviewed against the 200ms ceiling',
  'patterns/install-prompt.tsx: medium': 'pre-existing: 250ms entry of a bottom sheet, unreviewed against the 200ms ceiling',
  'primitives/sheet.tsx: medium': 'pre-existing: 250ms sheet slide, unreviewed against the 200ms ceiling',
};

/** Every violation found in one file's source (comments removed). */
const violations = (source: string): string[] => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const out: string[] = [];
  for (const [, , classes] of code.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) {
    for (const m of classes.matchAll(/(?<![\w-])(?:[^\s]*:)?delay-(?:(\d+)|\[(\d+)ms\])(?![\w-])/g)) {
      if (Number(m[1] ?? m[2]) > STAGGER_MS) out.push(`delay ${m[0]} > ${STAGGER_MS}ms`);
    }
    if (!/(?<![\w-])(?:[^\s]*:)?animate-in(?![\w-])/.test(classes)) continue;
    for (const m of classes.matchAll(/duration-\(--duration-([a-z]+)\)/g)) {
      if ((tokens.get(m[1]) ?? 0) > ENTRY_MS) out.push(`entry duration: ${m[1]}`);
    }
  }
  return out;
};

describe('css motion budget', () => {
  it('reads the duration tokens', () => {
    expect(tokens.get('base')).toBe(150);
  });

  it('catches an over-budget stagger and an over-budget entry', () => {
    expect(violations('const a = "animate-in delay-200 duration-(--duration-base)";')).toEqual(['delay delay-200 > 150ms']);
    expect(violations('const a = "[&>*]:delay-[300ms]";')).toHaveLength(1);
    expect(violations('const a = "animate-in duration-(--duration-slow)";')).toEqual(['entry duration: slow']);
    expect(violations('const a = "transition-transform duration-(--duration-slow)";')).toEqual([]);
  });

  it('no primitive or pattern overruns the stagger window or the entry ceiling', () => {
    const bad = DIRS.flatMap(walk).flatMap((file) => {
      const key = relative(SRC, file).split(sep).join('/');
      return violations(readFileSync(file, 'utf8'))
        .filter((hit) => !(`${key}: ${hit.replace('entry duration: ', '')}` in ALLOWED))
        .map((hit) => `${key}: ${hit}`);
    });
    expect(bad).toEqual([]);
  });
});
