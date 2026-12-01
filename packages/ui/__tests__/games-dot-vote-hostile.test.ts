/**
 * dot-vote-model under hostile or corrupted phone state: ids named like
 * Object.prototype members, huge or odd numbers, oversized idea lists.
 */
import { describe, expect, it } from 'vitest';
import { cleanBallot, dotsLeft, tallyDots } from '../src/games/dot-vote-model.js';

const parse = (s: string) => JSON.parse(s) as Record<string, number>;

describe('dot-vote-model hostile state', () => {
  it('keeps dots on an idea named __proto__', () => {
    const ids = ['__proto__', 'a'];
    const ballot = parse('{"__proto__": 2, "a": 1}');
    const clean = cleanBallot(ballot, ids);
    expect(Object.keys(clean).sort()).toEqual(['__proto__', 'a']);
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    const t = tallyDots({ p: ballot }, ids);
    expect(t.total).toBe(3);
    expect(t.rows[0]).toMatchObject({ id: '__proto__', dots: 2, people: 1, rank: 1 });
  });

  it('does not read inherited members as dots', () => {
    const ids = ['constructor', 'toString', 'a'];
    expect(cleanBallot({}, ids)).toEqual({});
    expect(tallyDots({ p: {} }, ids).voters).toBe(0);
    expect(dotsLeft({})).toBe(3);
  });

  it('drops NaN, Infinity, negative, -0 and non-number dots', () => {
    const ballot = { a: NaN, b: Infinity, c: -1, d: -0, e: '2' as unknown as number };
    const ids = ['a', 'b', 'c', 'd', 'e'];
    expect(cleanBallot(ballot, ids)).toEqual({});
    expect(dotsLeft(ballot)).toBe(3);
    expect(tallyDots({ p: ballot }, ids).total).toBe(0);
  });

  it('caps a huge count at the person limit and never overflows the total', () => {
    const ballots: Record<string, Record<string, number>> = {};
    for (let i = 0; i < 50; i++) ballots[`p${i}`] = { a: Number.MAX_VALUE, b: 1e308 };
    const t = tallyDots(ballots, ['a', 'b']);
    expect(Number.isFinite(t.total)).toBe(true);
    expect(t.total).toBe(150);
  });

  it('ignores hostile rules instead of locking the ballot', () => {
    const rules = { dots: NaN, maxPerIdea: -5 };
    expect(cleanBallot({ a: 2 }, ['a'], rules)).toEqual({ a: 2 });
    expect(cleanBallot({ a: 9 }, ['a'], { dots: Infinity })).toEqual({ a: 3 });
  });

  it('tolerates null and non-object ballots', () => {
    const ballots = { p: null, q: 7, r: 'x' } as unknown as Record<string, Record<string, number>>;
    const t = tallyDots(ballots, ['a']);
    expect(t.voters).toBe(0);
    expect(t.total).toBe(0);
  });

  it('handles an oversized idea list with duplicates quickly and counts once', () => {
    const ids = Array.from({ length: 20000 }, (_, i) => `i${i % 5000}`);
    const t = tallyDots({ p: { i0: 2, i4999: 1 } }, ids);
    expect(t.rows).toHaveLength(5000);
    expect(t.total).toBe(3);
  });

  it('hands back ballot entries that behave like ordinary properties, even for __proto__', () => {
    const out = cleanBallot(JSON.parse('{"__proto__":2,"a":1}') as never, ['__proto__', 'a']);
    for (const id of ['__proto__', 'a']) {
      expect(Object.getOwnPropertyDescriptor(out, id)).toMatchObject({
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    out.a = 5;
    expect(out.a).toBe(5);
    expect(delete out.a).toBe(true);
    expect(Object.keys(out)).toEqual(['__proto__']);
  });
});
