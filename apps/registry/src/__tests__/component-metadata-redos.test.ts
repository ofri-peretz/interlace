import { describe, expect, it } from 'vitest';

import { extractRRules } from '@/lib/component-metadata';

describe('extractRRules', () => {
  it('stays fast on an unclosed row padded with whitespace', () => {
    const start = performance.now();
    expect(extractRRules(`| R1 |${' '.repeat(4000)}`)).toEqual([]);
    // Milliseconds when linear; many seconds with cubic backtracking.
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('trims cells, including ones that wrap or hold only spaces', () => {
    const source = [
      ' * | Rule | Concept | Location |',
      ' * |------|---------|----------|',
      ' * | R1   |  focus  | the root |',
      ' * | R2   |   |',
      ' *   wrapped | x |',
      ' * | R3 || empty cell |',
    ].join('\n');

    expect(extractRRules(source)).toEqual([
      { rule: 'R1', concept: 'focus', location: 'the root' },
      { rule: 'R2', concept: '', location: 'wrapped' },
    ]);
  });

  it('starts the next row right after the closing pipe', () => {
    expect(extractRRules('|R1|a|b|R2|c|d|R3|e|f|')).toEqual([
      { rule: 'R1', concept: 'a', location: 'b' },
      { rule: 'R3', concept: 'e', location: 'f' },
    ]);
  });
});
