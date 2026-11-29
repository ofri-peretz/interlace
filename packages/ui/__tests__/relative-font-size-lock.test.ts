/**
 * Relative font size lock: no shipped component sets its text size in pixels.
 *
 * Every size on the type scale is in rem (`structure/type.css`), so it grows
 * when a reader raises the browser's text size. A class like `text-[10px]`
 * does not: it stays 10px while the text around it grows, which is the reader
 * WCAG 1.4.4 (Resize text) protects. The same size in rem
 * (`text-[0.625rem]`) looks identical at the default 16px and follows the
 * setting. Three labels (timeline map ticks and lanes, strand field) were in
 * px before this lock.
 *
 * Share images are out of scope: they render to a fixed-size picture, where
 * pixels are the right unit, and they set sizes as numbers, not classes.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');
const STYLES = resolve(__dirname, '../styles');

const walk = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path, ext);
    return ext.test(name) && !/\.(stories|test)\./.test(name) ? [path] : [];
  });

const COMPONENTS = walk(SRC, /\.tsx?$/);
const SHEETS = walk(STYLES, /\.css$/);

const strip = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** `text-[10px]`, with any variant prefix, in code (comments removed). */
const pxClasses = (source: string): string[] =>
  strip(source).match(/(?<![\w-])(?:[\w[\]&_>=*.():-]*:)?text-\[\s*\d*\.?\d+px\s*\]/g) ?? [];

/** `font-size: 10px` in a stylesheet (comments removed). */
const pxDeclarations = (source: string): string[] =>
  strip(source).match(/font-size\s*:\s*\d*\.?\d+px/g) ?? [];

describe('text sizes follow the reader’s text-size setting', () => {
  it('reads real files', () => {
    expect(COMPONENTS.length).toBeGreaterThan(100);
    expect(SHEETS.length).toBeGreaterThan(5);
  });

  it('no component sets a font size in px', () => {
    const bad = COMPONENTS.flatMap((file) =>
      pxClasses(readFileSync(file, 'utf8')).map(
        (hit) => `${relative(SRC, file)}: ${hit} (use rem, e.g. text-[0.625rem], or a type-scale token)`,
      ),
    );
    expect(bad).toEqual([]);
  });

  it('no stylesheet sets a font size in px', () => {
    const bad = SHEETS.flatMap((file) =>
      pxDeclarations(readFileSync(file, 'utf8')).map((hit) => `${relative(STYLES, file)}: ${hit}`),
    );
    expect(bad).toEqual([]);
  });

  it('catches the classes it exists for', () => {
    expect(pxClasses("'fill-current text-[10px]'")).toHaveLength(1);
    expect(pxClasses("'md:text-[11px] sm:text-[9.5px]'")).toHaveLength(2);
    expect(pxClasses("'text-[0.625rem] text-[0.75em] text-ui-sm'")).toHaveLength(0);
    expect(pxClasses("'text-[min(2.5rem,12cqi)] text-[CanvasText]'")).toHaveLength(0);
    expect(pxClasses('// the old text-[10px] in a comment is fine')).toHaveLength(0);
    expect(pxDeclarations('.a { font-size: 12px; }')).toHaveLength(1);
    expect(pxDeclarations('.a { font-size: 0.75rem; } /* font-size: 12px */')).toHaveLength(0);
  });
});
