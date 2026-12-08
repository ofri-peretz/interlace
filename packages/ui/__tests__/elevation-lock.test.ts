import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Elevation ladder (LAYOUT_PHILOSOPHY): one shadow per surface role, so depth
// says what a surface is. Floating surfaces anchored to a trigger sit on
// `shadow-lg`; modal surfaces that take over the page sit one step higher on
// `shadow-xl`. Radix ships the same split (popover shadow-5, dialog shadow-6).
const FLOATING = [
  'primitives/popover.tsx',
  'primitives/hover-card.tsx',
  'primitives/dropdown-menu.tsx',
  'primitives/context-menu.tsx',
  'primitives/select.tsx',
  'primitives/combobox.tsx',
  'primitives/toast.tsx',
  'charts/chart-tooltip.tsx',
  'patterns/topbar-nav.tsx',
];
const MODAL = [
  'primitives/dialog.tsx',
  'primitives/alert-dialog.tsx',
  'primitives/sheet.tsx',
  'primitives/drawer.tsx',
];

const SHADOW = /\bshadow-(?:2xs|xs|sm|md|lg|xl|2xl)\b/g;
// Inputs and triggers keep their resting `shadow-xs`/`shadow-sm`; only the
// overlay steps are under the ladder.
const OVERLAY_STEPS = new Set(['shadow-md', 'shadow-lg', 'shadow-xl', 'shadow-2xl']);

function overlayShadows(file: string): string[] {
  const src = readFileSync(join(__dirname, '..', 'src', file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  return [...new Set(src.match(SHADOW) ?? [])].filter((s) => OVERLAY_STEPS.has(s));
}

describe('elevation ladder', () => {
  it.each(FLOATING)('%s floats on shadow-lg', (file) => {
    expect(overlayShadows(file)).toEqual(['shadow-lg']);
  });
  it.each(MODAL)('%s is modal on shadow-xl', (file) => {
    expect(overlayShadows(file)).toEqual(['shadow-xl']);
  });
});
