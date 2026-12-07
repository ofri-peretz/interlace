/**
 * Order model against hostile phone input: a non-array order, a huge list that would make the
 * pairwise score quadratic, a non-finite point budget, and moves with NaN positions.
 */
import { describe, expect, it } from 'vitest';
import { dealOrder, moveItem, scoreOrder } from '../src/games/order-model.js';

describe('order-model hostile input', () => {
  it('refuses a non-array order with a RangeError, not a TypeError', () => {
    for (const bad of [null, undefined, 'abc', { length: 2 }, 42]) {
      expect(() => scoreOrder(bad as never, ['a', 'b'])).toThrow(RangeError);
      expect(() => scoreOrder(['a', 'b'], bad as never)).toThrow(RangeError);
    }
  });

  it('refuses a huge list instead of doing quadratic work', () => {
    const big = Array.from({ length: 50_000 }, (_, i) => `i${i}`);
    const start = Date.now();
    expect(() => scoreOrder(big, big)).toThrow(RangeError);
    expect(Date.now() - start).toBeLessThan(500);
  }, 2000);

  it('falls back to 100 points when maxPoints is not a finite number', () => {
    for (const maxPoints of [NaN, Infinity, -Infinity, '9' as never]) {
      expect(scoreOrder(['a', 'b'], ['a', 'b'], { maxPoints }).points).toBe(100);
    }
  });

  it('writes a __proto__ id without touching the prototype', () => {
    const r = scoreOrder(['__proto__', 'a'], ['__proto__', 'a']);
    expect(r.perfect).toBe(true);
    expect(({} as Record<string, unknown>).a).toBeUndefined();
  });

  it('leaves the order alone for a NaN move', () => {
    expect(moveItem(['a', 'b', 'c'], NaN, 1)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 0, NaN)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], Infinity, 1)).toEqual(['a', 'b', 'c']);
  });

  it('clamps an infinite target', () => {
    expect(moveItem(['a', 'b', 'c'], 0, Infinity)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, -Infinity)).toEqual(['c', 'a', 'b']);
  });

  it('deals an empty list for a non-array', () => {
    expect(dealOrder(null as never, 1)).toEqual([]);
  });

  it('says why it refuses, so a phone gets a reason and not a blank error', () => {
    expect(() => scoreOrder(null as never, ['a'])).toThrow('order and correct must be arrays');
    expect(() => scoreOrder(['a', 'a'], ['a', 'a'])).toThrow('ids must be unique');
    expect(() => scoreOrder(['a', 'c'], ['a', 'b'])).toThrow('order must hold exactly the same ids as correct');
  });

  it('takes exactly 500 items and refuses 501 on either side', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `i${i}`);
    expect(scoreOrder(ids(500), ids(500)).perfect).toBe(true);
    expect(() => scoreOrder(ids(501), ids(500))).toThrow('at most 500 items');
    expect(() => scoreOrder(ids(500), ids(501))).toThrow('at most 500 items');
  });

  it('deals an empty round as empty, not a hole', () => {
    expect(dealOrder([], 1)).toEqual([]);
  });

  it('leaves the order alone when the item to move is off either end', () => {
    expect(moveItem(['a', 'b', 'c'], -1, 0)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 3, 0)).toEqual(['a', 'b', 'c']);
  });

  it('still scores an ordinary round', () => {
    expect(scoreOrder(['b', 'a'], ['a', 'b'])).toMatchObject({ inPlace: 0, pairs: 0, points: 0 });
    expect(scoreOrder(['a', 'b'], ['a', 'b'])).toMatchObject({ perfect: true, points: 100 });
  });
});
