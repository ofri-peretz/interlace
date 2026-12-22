import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', 'src');
const code = (file: string) =>
  readFileSync(join(SRC, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) =>
  /\.tsx?$/.test(f),
);
const using = (pattern: RegExp) => files.filter((f) => pattern.test(code(f))).sort();

// Every rule here is written down already; these keep the source on it.
describe('surface rules', () => {
  it('no weight above 700 (TYPOGRAPHY_PHILOSOPHY: 400/500/600/700)', () => {
    expect(using(/\bfont-(?:extrabold|black)\b/)).toEqual([]);
  });

  it('shadow-xl belongs to surfaces that take over the page (LAYOUT_PHILOSOPHY)', () => {
    expect(using(/\bshadow-(?:xl|2xl)\b/)).toEqual([
      'primitives/alert-dialog.tsx',
      'primitives/dialog.tsx',
      'primitives/drawer.tsx',
      'primitives/sheet.tsx',
    ]);
  });

  it('shadow-md is not a step on the ladder', () => {
    expect(using(/\bshadow-md\b/)).toEqual([]);
  });

  it.each(['primitives/reading-settings.tsx', 'patterns/pull-to-refresh.tsx'])(
    '%s dims a disabled control to 50, like every other control',
    (file) => {
      expect(code(file).match(/disabled:opacity-\d+/g)).toEqual(['disabled:opacity-50']);
    },
  );

  it('the selected calendar day answers a hover', () => {
    expect(code('primitives/calendar.tsx')).toMatch(/'bg-primary [^']*hover:bg-primary\/90/);
  });

  it('a checkbox answers a hover, unless it is disabled', () => {
    expect(code('primitives/checkbox.tsx')).toContain(
      'not-data-[disabled]:not-aria-invalid:hover:border-primary',
    );
  });

  it('alert dialog actions use the shared focus ring', () => {
    const src = code('primitives/alert-dialog.tsx');
    expect(src).toContain('focus-visible:ring-ring');
    expect(src).not.toContain('focus-visible:outline-2');
  });
});
