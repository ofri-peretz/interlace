/**
 * Tally model against hostile room state: counts that overflow, duplicate option ids,
 * prototype-named ids, inherited counts, and an oversized option list.
 */
import { describe, expect, it } from 'vitest';
import { tally, wholePercents } from '../src/games/tally-model.js';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('tally hostile room state', () => {
  it('survives counts so large their total overflows', () => {
    const t = tally(['a', 'b'], { a: 1e308, b: 1e308 });
    expect(Number.isFinite(t.total)).toBe(true);
    expect(sum(t.rows.map((r) => r.percent))).toBe(100);
    for (const r of t.rows) {
      expect(Number.isFinite(r.share)).toBe(true);
      expect(Number.isFinite(r.count)).toBe(true);
    }
  });

  it('wholePercents stays finite when the total overflows', () => {
    const p = wholePercents([Number.MAX_VALUE, Number.MAX_VALUE]);
    expect(p.every(Number.isFinite)).toBe(true);
    expect(sum(p)).toBe(100);
  });

  it('counts a duplicated option id once', () => {
    const t = tally(['a', 'a', 'b'], { a: 3, b: 1 });
    expect(t.total).toBe(4);
    expect(t.rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(sum(t.rows.map((r) => r.percent))).toBe(100);
  });

  it('treats prototype-named ids as ordinary options', () => {
    const counts = JSON.parse('{"__proto__": 2, "constructor": 1}') as Record<string, number>;
    const t = tally(['__proto__', 'constructor', 'toString'], counts);
    expect(t.rows.map((r) => r.count)).toEqual([2, 1, 0]);
    expect(t.total).toBe(3);
  });

  it('ignores counts inherited from a prototype', () => {
    const counts = Object.create({ a: 99 }) as Record<string, number>;
    expect(tally(['a'], counts).total).toBe(0);
  });

  it('adds the viewer vote once for a prototype-named vote', () => {
    const t = tally(['__proto__', 'b'], {}, { vote: '__proto__' });
    expect(t.rows[0]).toMatchObject({ count: 1, mine: true, percent: 100 });
  });

  it('does not hang or blow the stack on a huge option list', () => {
    const ids = Array.from({ length: 200_000 }, (_, i) => `o${i}`);
    const t = tally(ids, { o5: 3 });
    expect(t.total).toBe(3);
    expect(t.rows.length).toBeLessThanOrEqual(200_000);
  }, 5000);

  it('treats NaN, Infinity and negative counts as zero', () => {
    const t = tally(['a', 'b', 'c'], { a: NaN, b: Infinity, c: -4 });
    expect(t.total).toBe(0);
    expect(t.rows.every((r) => r.percent === 0 && !r.leading)).toBe(true);
  });

  it('caps each count at the same ceiling and floors fractions', () => {
    const t = tally(['a', 'b', 'c'], { a: 5e12, b: 1e12, c: 2.9 });
    expect(t.rows.map((r) => r.count)).toEqual([1e12, 1e12, 2]);
    expect(t.rows[0]?.leading && t.rows[1]?.leading).toBe(true);
    expect(t.rows[2]?.leading).toBe(false);
  });

  it('ignores a count that is not a number', () => {
    const counts = { a: '7' } as unknown as Record<string, number>;
    expect(tally(['a'], counts).total).toBe(0);
  });

  it('wholePercents clamps negative and fractional input', () => {
    expect(wholePercents([-5, 1.9, 1])).toEqual([0, 50, 50]);
  });

  it('counts exactly one vote and leaves a fractional or zero count at zero', () => {
    const t = tally(['a', 'b', 'c'], { a: 1, b: 0.9, c: 0 });
    expect(t.rows.map((r) => r.count)).toEqual([1, 0, 0]);
    expect(t.rows.map((r) => r.leading)).toEqual([true, false, false]);
  });

  it('marks every tied leader and nobody when there are no votes', () => {
    expect(tally(['a', 'b'], { a: 2, b: 2 }).rows.map((r) => r.leading)).toEqual([true, true]);
    expect(tally(['a'], {}).rows[0]?.leading).toBe(false);
    expect(tally([], {})).toEqual({ rows: [], total: 0 });
  });
});
