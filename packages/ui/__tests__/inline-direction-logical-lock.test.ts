/**
 * Inline direction lock: components place things with logical sides
 * (`ps-*`, `me-*`, `border-s`, `start-*`, `end-*`), never physical ones
 * (`pl-*`, `mr-*`, `border-l`, `left-*`, `right-*`).
 *
 * A physical side is right in English and backwards in Hebrew or Arabic:
 * a callout's accent bar lands on the far edge, a menu's check mark sits
 * after its label, a blockquote's rule is on the wrong side of the quote.
 * Logical sides follow `dir`, so one class is right in both. Nothing renders
 * an error when this slips, which is why it is a lock. Its sibling for text
 * alignment is `text-align-logical-lock.test.ts`.
 *
 * Physical classes stay only where the side is the point, and each one is
 * listed below with its reason.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.tsx?$/.test(name) && !/\.stories\./.test(name) ? [path] : [];
  });

/** Physical on purpose, by file. Every entry carries its reason. */
const ALLOWED: Record<string, { classes: string[]; why: string }> = {
  'primitives/sheet.tsx': {
    classes: ['right-0', 'left-0', 'border-l', 'border-r'],
    why: 'the classes are the resolved screen edge; `side="start" | "end"` maps to one from `DirectionProvider`, because the popup is portalled out of any `dir` wrapper',
  },
  'primitives/drawer.tsx': {
    classes: ['border-l', 'border-r', 'after:left-full', 'after:right-full'],
    why: 'the classes are the resolved screen edge and swipe; `direction="start" | "end"` maps to one from `DirectionProvider`, because the panel is portalled',
  },
  'patterns/timeline-map.tsx': {
    classes: ['left-0', 'pr-4', 'left-40'],
    why: 'the time axis runs left to right, and its label column is pinned to it',
  },
  'primitives/tooltip.tsx': {
    classes: ['data-[side=left]:right-0', 'data-[side=right]:left-0'],
    why: 'Base UI reports the resolved physical side in `data-side`; the arrow sits on the opposite screen edge (logical sides use `data-[side=inline-*]`)',
  },
  // Charts plot on an x axis that runs left to right in every script, as
  // published charts in Hebrew and Arabic do, so the row of axis labels pads
  // like the plot. Everything else in a chart (inline deltas, side panels)
  // follows the reading direction; the whole folder used to be exempt, and a
  // delta's glyph gap and a graph's detail border sat on the wrong side.
  'charts/distribution.tsx': {
    classes: ['pl-[4.889%]'],
    why: 'the x-axis label row starts where the left-to-right plot does',
  },
  'charts/time-series.tsx': {
    classes: ['pl-[4.889%]'],
    why: 'the x-axis label row starts where the left-to-right plot does',
  },
  'effects/sheen.tsx': {
    classes: ['left-0'],
    why: 'a decorative sweep that starts off-screen with `-translate-x-full`',
  },
};

/**
 * `left-1/2` or `left-[50%]` with `-translate-x-1/2` centres, which is the same in both
 * directions. Other symmetric values (`left-[50cqw]`) are not exempt: allowlist them above.
 */
const CENTRING = /(?:^|:)left-(?:1\/2|\[50%\])$/;

/** Class-string matches, with comments removed so prose may name the old classes. */
const physical = (source: string): string[] => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const prefix = String.raw`(?<![\w-])(?:[\w:[\]&_>=*.()-]*:)?-?`;
  const spacing = String.raw`(?:scroll-)?[pm][lr]-[^\s'"\`]+`;
  const border = String.raw`border-[lr](?:-[^\s'"\`]+)?(?![\w-])`;
  const corner = String.raw`rounded-(?:[lr]|tl|tr|bl|br)(?:-[^\s'"\`]+)?(?![\w-])`;
  const inset = String.raw`(?:left|right)-[^\s'"\`]+`;
  const re = new RegExp(`${prefix}(?:${spacing}|${border}|${corner}|${inset})`, 'g');
  return (code.match(re) ?? []).filter((hit) => !CENTRING.test(hit));
};

const FILES = walk(SRC);

describe('inline direction is logical', () => {
  it('reads real files', () => {
    expect(FILES.length).toBeGreaterThan(100);
  });

  it('no component uses a physical side it does not need', () => {
    const bad = FILES.flatMap((file) => {
      const key = relative(SRC, file).split(sep).join('/');
      const allowed = ALLOWED[key]?.classes ?? [];
      return physical(readFileSync(file, 'utf8'))
        .filter((hit) => !allowed.includes(hit))
        .map((hit) => `${key}: ${hit}`);
    });
    expect(bad).toEqual([]);
  });

  it('every allowance is still needed', () => {
    const stale = Object.entries(ALLOWED).flatMap(([key, { classes }]) => {
      const hits = new Set(physical(readFileSync(join(SRC, key), 'utf8')));
      return classes.filter((c) => !hits.has(c)).map((c) => `${key}: ${c}`);
    });
    expect(stale).toEqual([]);
  });

  it('catches the classes it exists for', () => {
    expect(physical("cn('pl-8 pr-2', 'md:ml-auto', '-mr-2')")).toHaveLength(4);
    expect(physical("'border-l-4 border-l-primary border-r'")).toHaveLength(3);
    expect(physical("'absolute right-2 top-4 data-[inset]:left-8'")).toHaveLength(2);
    expect(physical("'[&_blockquote]:pl-6 rounded-l-lg rounded-tr-md'")).toHaveLength(3);
    expect(physical("'rounded-lg left-1/2 -translate-x-1/2 after:left-1/2'")).toHaveLength(0);
    expect(physical("'ps-8 pe-2 ms-auto border-s-4 start-2 end-4 px-4 inset-x-0'")).toHaveLength(0);
    expect(physical('// pl-8 in a comment is fine')).toHaveLength(0);
  });
});
