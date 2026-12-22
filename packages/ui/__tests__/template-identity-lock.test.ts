/**
 * Page templates: the default skip link has a focusable target, and the page frame carries the thread.
 * Source-level on purpose, like `signature-lock`: it reads what the template itself draws,
 * not what a consumer happens to put in a slot.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

const DIR = join(__dirname, '../src/templates');
const read = (file: string) => readFileSync(join(DIR, file), 'utf8');

const withMain = readdirSync(DIR).filter((f) => f.endsWith('.tsx') && /^\s*<main\b/m.test(read(f)));

it('finds the templates', () => {
  expect(withMain.length).toBeGreaterThan(10);
});

it.each(withMain)('%s gives the default skip link (#main) a target that takes focus', (file) => {
  expect(read(file)).toMatch(/^\s*<main\s+id="main"\s+tabIndex=\{-1\}/m);
});

it.each(['landing', 'dashboard', 'blog-home', 'stats'])(
  '%s draws the thread in its own frame',
  (name) => {
    expect(read(`${name}-template.tsx`)).toMatch(/strand-a|<(?:ThreadMark|HeroStrand)\b/);
  },
);
