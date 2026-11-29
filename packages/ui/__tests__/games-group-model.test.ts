/**
 * The helpers every way of splitting a room shares: the seeded random a host can replay, the
 * shuffle, the snake deal, and the checks on untrusted data. These pin the behaviour a host or a
 * replay depends on (exact runs, exact piles, the random calls made), not how it is computed.
 */
import { describe, expect, it } from 'vitest';

import { clampCount, isId, isRecord, seededRandom, shuffled, smallestIndex, snakeDeal } from '../src/games/group-model.js';

const draw = (random: () => number, n: number) => Array.from({ length: n }, () => random());

describe('seededRandom', () => {
  // mulberry32: the first draw for seed 1 is the well-known 0.6270739405881613.
  it('replays the standard mulberry32 run for a seed', () => {
    expect(draw(seededRandom(1), 5)).toEqual([
      0.6270739405881613, 0.002735721180215478, 0.5274470399599522, 0.9810509674716741, 0.9683778982143849,
    ]);
    expect(draw(seededRandom(42), 5)).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423,
    ]);
  });

  it('reads the seed as an unsigned 32-bit number', () => {
    expect(draw(seededRandom(-1), 3)).toEqual([0.8964226141106337, 0.189478256739676, 0.7156526781618595]);
    // 2^32 + 7 wraps to 7, so it is the same run as 7.
    expect(draw(seededRandom(2 ** 32 + 7), 3)).toEqual(draw(seededRandom(7), 3));
    expect(draw(seededRandom(2 ** 32 + 7), 2)).toEqual([0.011704753153026104, 0.06195825757458806]);
  });

  it('stays in [0, 1) and different seeds give different runs', () => {
    for (const v of draw(seededRandom(99), 200)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(draw(seededRandom(1), 3)).not.toEqual(draw(seededRandom(2), 3));
  });
});

describe('shuffled', () => {
  const sequence = (values: number[]) => {
    let i = 0;
    return () => values[i++] as number;
  };

  it('does not touch the input and keeps every item', () => {
    const input = ['a', 'b', 'c', 'd', 'e'];
    const out = shuffled(input, seededRandom(3));
    expect(input).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(out).not.toBe(input);
    expect([...out].sort()).toEqual(input);
  });

  it('swaps from the end down, picking j in [0, i] from the random it is given', () => {
    // i = 3: j = floor(.5 * 4) = 2; i = 2: j = floor(.5 * 3) = 1; i = 1: j = floor(.5 * 2) = 1.
    expect(shuffled(['a', 'b', 'c', 'd'], () => 0.5)).toEqual(['a', 'd', 'b', 'c']);
    // 0 always picks the first slot: d to the front, then c, then b.
    expect(shuffled(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a']);
    // i = 3: j = floor(.99 * 4) = 3; i = 2: j = floor(.34 * 3) = 1; i = 1: j = 1.
    expect(shuffled(['a', 'b', 'c', 'd'], sequence([0.99, 0.34, 0.5]))).toEqual(['a', 'c', 'b', 'd']);
  });

  it('draws exactly one random number for each swap, and none for fewer than two items', () => {
    for (const [n, calls] of [[0, 0], [1, 0], [2, 1], [5, 4]] as const) {
      let count = 0;
      shuffled(Array.from({ length: n }, (_, i) => i), () => (count++, 0.3));
      expect(count).toBe(calls);
    }
  });

  it('holds a random that returns 1 or more below 1, so no index runs off the end', () => {
    expect(shuffled(['a', 'b', 'c'], () => 1)).toEqual(['a', 'b', 'c']);
    expect(shuffled(['a', 'b', 'c'], () => 7)).toEqual(['a', 'b', 'c']);
  });

  it('is repeatable with a seeded random and uses Math.random by default', () => {
    expect(shuffled([1, 2, 3, 4, 5, 6], seededRandom(5))).toEqual(shuffled([1, 2, 3, 4, 5, 6], seededRandom(5)));
    expect([...shuffled([1, 2, 3, 4, 5, 6])].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('snakeDeal', () => {
  it('deals first to last then back, so the best are spread', () => {
    expect(snakeDeal([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 6, 7], [2, 5], [3, 4]]);
    expect(snakeDeal([1, 2, 3, 4, 5, 6], 2)).toEqual([[1, 4, 5], [2, 3, 6]]);
  });

  it('no pile is more than one larger than another', () => {
    const piles = snakeDeal(Array.from({ length: 11 }, (_, i) => i), 4);
    const sizes = piles.map((p) => p.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(piles.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 11 }, (_, i) => i));
  });

  it('makes the piles asked for, empty when there is nothing to deal', () => {
    expect(snakeDeal([], 3)).toEqual([[], [], []]);
    expect(snakeDeal(['a'], 3)).toEqual([['a'], [], []]);
  });
});

describe('smallestIndex', () => {
  it('is the first of the smallest, and -1 for no sizes', () => {
    expect(smallestIndex([])).toBe(-1);
    expect(smallestIndex([3, 1, 2, 1])).toBe(1);
    expect(smallestIndex([1, 3, 2])).toBe(0);
    expect(smallestIndex([2, 2, 2])).toBe(0);
    expect(smallestIndex([5])).toBe(0);
    expect(smallestIndex([4, 3, 2, 1])).toBe(3);
  });
});

describe('clampCount', () => {
  it('floors, clamps to [min, max], and sends anything that is not a finite number to min', () => {
    expect(clampCount(3.9, 1, 5)).toBe(3);
    expect(clampCount(0, 1, 5)).toBe(1);
    expect(clampCount(9, 1, 5)).toBe(5);
    expect(clampCount(Number.NaN, 2, 5)).toBe(2);
    expect(clampCount(Infinity, 2, 5)).toBe(2);
  });
});

describe('isRecord and isId', () => {
  it('isRecord is true only for a plain object', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    for (const v of [null, undefined, [], [1], 'text', 5, true]) expect(isRecord(v)).toBe(false);
  });

  it('isId is true only for a short word string', () => {
    expect(isId('a_b-1')).toBe(true);
    expect(isId('x'.repeat(64))).toBe(true);
    for (const v of ['', 'x'.repeat(65), 'a b', 'a.b', 12, ['a'], { toString: () => 'abc' }, null, undefined]) {
      expect(isId(v)).toBe(false);
    }
  });
});
