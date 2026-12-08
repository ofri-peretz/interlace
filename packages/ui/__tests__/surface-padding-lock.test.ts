/**
 * Surface padding lock: the kind of surface sets its padding, and what sits
 * inside it is closer together than it is to the edge.
 *
 * AlertDialog shipped with `p-(--spacing-lg)`, a token nothing defined, so its
 * text touched the border; HoverCard had the same bug with `--spacing-md`.
 * shadcn/ui and Radix settle on the same ladder (LAYOUT_PHILOSOPHY §3):
 * a modal gets 24px, a floating card 16px, a menu 8px. The gap between the
 * children must be smaller than the padding (proximity: the edge separates
 * more than the siblings do), so a dialog is `gap-4 p-6`, not `gap-6 p-6`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const PRIMITIVES = resolve(__dirname, '../src/primitives');

/** [file, data-slot, padding step] — step n is 4n px. */
const SURFACES: [string, string, number][] = [
  ['dialog', 'dialog-content', 6],
  ['alert-dialog', 'alert-dialog-popup', 6],
  ['sheet', 'sheet-header', 6],
  ['sheet', 'sheet-footer', 6],
  ['popover', 'popover-content', 4],
  ['hover-card', 'hover-card-popup', 4],
  ['dropdown-menu', 'dropdown-menu-content', 2],
  ['context-menu', 'context-menu-content', 2],
];

/** The first class line within 8 lines after the slot that sets padding. */
const classesOf = (file: string, slot: string): string => {
  const lines = readFileSync(resolve(PRIMITIVES, `${file}.tsx`), 'utf8').split('\n');
  const at = lines.findIndex((l) => l.includes(`data-slot="${slot}"`));
  expect(at, `${file}.tsx has no data-slot="${slot}"`).toBeGreaterThanOrEqual(0);
  const line = lines.slice(at, at + 9).find((l) => /(?<![\w-])p-\S/.test(l));
  expect(line, `${slot} sets no padding`).toBeDefined();
  return line!;
};

const step = (classes: string, util: string): number | undefined => {
  const m = classes.match(new RegExp(`(?<![\\w:-])${util}-(\\d+)(?![\\w.])`));
  return m ? Number(m[1]) : undefined;
};

describe('surface padding', () => {
  it.each(SURFACES)('%s %s pads by step %i', (file, slot, want) => {
    expect(step(classesOf(file, slot), 'p')).toBe(want);
  });

  it.each(SURFACES)('%s %s keeps its gap under its padding', (file, slot) => {
    const classes = classesOf(file, slot);
    const gap = step(classes, 'gap');
    if (gap !== undefined) expect(gap).toBeLessThan(step(classes, 'p')!);
  });
});
