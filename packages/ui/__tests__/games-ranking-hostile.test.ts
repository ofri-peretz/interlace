/**
 * Ranking model against hostile participant input: orders that are not arrays, forged or
 * repeated ids, prototype keys, empty lists and wide rooms.
 */
import { describe, expect, it } from 'vitest';
import { isFullRanking, roomAgreement, tallyRankings } from '../src/games/ranking-model.js';

const ITEMS = ['a', 'b', 'c'];

describe('ranking-model hostile input', () => {
  it('leaves out an order that is not an array instead of throwing', () => {
    const forged = {
      s: 'abc',
      n: null,
      u: undefined,
      o: { length: 3, 0: 'a', 1: 'b', 2: 'c' },
      num: 3,
      set: new Set(ITEMS),
      ok: ['c', 'b', 'a'],
    } as never;
    const t = tallyRankings(forged, ITEMS);
    expect(t.people).toBe(1);
    expect(t.items.map((r) => r.id)).toEqual(['c', 'b', 'a']);
    expect(roomAgreement(forged, ITEMS)).toBe(1);
  });

  it('never calls an order that is not an array a full ranking', () => {
    for (const bad of ['abc', null, undefined, 3, { length: 3 }, new Set(ITEMS)]) {
      expect(isFullRanking(bad as never, ITEMS)).toBe(false);
    }
  });

  it('leaves out repeated, missing, extra and forged ids', () => {
    const rankings = {
      repeat: ['a', 'a', 'b'],
      missing: ['a', 'b'],
      extra: ['a', 'b', 'c', 'd'],
      forged: ['a', 'b', 'zz'],
      nums: [1, 2, 3],
      nested: [['a'], 'b', 'c'],
    } as never;
    expect(tallyRankings(rankings, ITEMS)).toMatchObject({ people: 0 });
    expect(tallyRankings(rankings, ITEMS).items.every((r) => r.meanPlace === null && r.points === 0)).toBe(true);
    expect(roomAgreement(rankings, ITEMS)).toBeNull();
  });

  it('handles prototype-named people and items without touching the prototype', () => {
    const rankings = JSON.parse('{"__proto__":["__proto__","constructor"],"constructor":["constructor","__proto__"],"toString":["__proto__","constructor"]}');
    const t = tallyRankings(rankings, ['__proto__', 'constructor']);
    expect(t.people).toBe(3);
    expect(t.items).toEqual([
      { id: '__proto__', points: 2, firsts: 2, meanPlace: 4 / 3 },
      { id: 'constructor', points: 1, firsts: 1, meanPlace: 5 / 3 },
    ]);
    expect(({} as Record<string, unknown>).points).toBeUndefined();
  });

  it('counts an item listed twice once', () => {
    const t = tallyRankings({ p: ['a', 'b'] }, ['a', 'b', 'a', 'b', 'a']);
    expect(t.people).toBe(1);
    expect(t.items.map((r) => [r.id, r.points])).toEqual([['a', 1], ['b', 0]]);
  });

  it('has nobody and no agreement for no rankings or no items', () => {
    expect(tallyRankings({}, ITEMS)).toMatchObject({ people: 0 });
    expect(tallyRankings({}, []).items).toEqual([]);
    expect(tallyRankings({ p: ['a'] }, []).items).toEqual([]);
    expect(roomAgreement({}, ITEMS)).toBeNull();
  });

  it('breaks a points tie by first places, then the given order, with no NaN', () => {
    const t = tallyRankings({ p: ['a', 'b', 'c'], q: ['c', 'b', 'a'] }, ITEMS);
    expect(t.items.map((r) => r.id)).toEqual(['a', 'c', 'b']);
    for (const r of t.items) {
      expect(Number.isFinite(r.points)).toBe(true);
      expect(r.meanPlace).not.toBeNaN();
    }
  });

  it('tallies a wide room of valid and forged orders, counting each person once', () => {
    const rankings: Record<string, unknown> = {};
    for (let i = 0; i < 20_000; i++) rankings[`p${i}`] = i % 2 ? ['a', 'b', 'c'] : i % 3 ? 'abc' : ['a'];
    const t = tallyRankings(rankings as never, ITEMS);
    expect(t.people).toBe(10_000);
    expect(t.items[0]).toMatchObject({ id: 'a', points: 20_000, firsts: 10_000, meanPlace: 1 });
  }, 10_000);

  it('keeps the agreement between 0 and 1', () => {
    const a = roomAgreement({ p: ['a', 'b', 'c'], q: ['c', 'b', 'a'], r: ['b', 'a', 'c'] }, ITEMS) as number;
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(1);
    expect(roomAgreement({ p: ['a'] }, ['a'])).toBe(1);
  });
});
