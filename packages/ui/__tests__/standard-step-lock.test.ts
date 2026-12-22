/**
 * Standard Step Lock
 *
 * A size with a step on Tailwind's scale uses that step: `w-22.5`, not
 * `w-[90px]`. The two draw the same pixels, but a literal hides that the
 * value is on the grid, and it does not follow a consumer's `--spacing`.
 * Values between steps (`h-[13px]`) and expressions (`w-[calc(…)]`) pass.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');
const SIZE =
  /\b(?:(?:min-|max-)?[wh]|size|gap(?:-[xy])?|[pm][xytrblse]?|ring)-\[([\d.]+)(px|rem)\]/g;

/** The literals in `text` that a half step (2px) of the scale already covers. */
function onScale(text: string): string[] {
  return [...text.matchAll(SIZE)]
    .filter(([, n, unit]) => (Number(n) * (unit === 'rem' ? 16 : 1)) % 2 === 0)
    .map(([hit]) => hit);
}

describe('standard step lock', () => {
  it('uses the standard step in every component', () => {
    const hits = (readdirSync(SRC, { recursive: true }) as string[])
      .filter((file) => /\.tsx?$/.test(file))
      .flatMap((file) =>
        onScale(readFileSync(join(SRC, file), 'utf8')).map((hit) => `${file}: ${hit}`),
      );
    expect(hits, 'Use the standard step: pixels / 4 (ring-* takes pixels).').toEqual([]);
  });

  it('tells a standard value from a real one-off', () => {
    expect(onScale('w-[90px] min-w-[8rem] ring-[6px] h-[13px] w-[calc(100%-2px)] w-22.5')).toEqual([
      'w-[90px]',
      'min-w-[8rem]',
      'ring-[6px]',
    ]);
  });
});
