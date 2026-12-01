/**
 * Word-cloud model against hostile participant input: forged entries, huge and invisible text,
 * duplicate ids, prototype keys, and a host config with non-finite sizes.
 */
import { describe, expect, it } from 'vitest';
import { buildCloud, centerOut, cloudOrder } from '../src/games/word-cloud-model.js';

const keys = (c: ReturnType<typeof buildCloud>) => c.words.map((w) => w.key);

describe('word-cloud-model hostile input', () => {
  it('skips an entry that is not a string or an entry object, and counts the rest', () => {
    const bad = [null, undefined, 5, {}, { text: null }, { text: 7 }, { text: ['a'] }, { by: 'x' }, true];
    const c = buildCloud([...(bad as never[]), 'coffee', { text: 'Coffee', by: 'a' }]);
    expect(c.total).toBe(2);
    expect(keys(c)).toEqual(['coffee']);
  });

  it('gives an empty cloud for nothing, blanks and invisible characters', () => {
    for (const entries of [[], ['', '   ', '\t\n'], ['\u200b\u200d\u2060', '\u202e', '\u0000\u0007']]) {
      expect(buildCloud(entries)).toEqual({ words: [], total: 0, distinct: 0 });
    }
  });

  it('keeps a huge word and a huge run of words bounded and counted once each', () => {
    const c = buildCloud(['a'.repeat(1_000_000), 'a '.repeat(250_000), 'b'.repeat(1_000_000)]);
    expect(c.total).toBe(3);
    expect(c.distinct).toBe(3);
    expect(c.words.every((w) => w.count === 1 && w.share > 0 && w.share <= 1)).toBe(true);
  }, 10_000);

  it('groups a trailing zero-width mark with its word but keeps a mid-word one apart', () => {
    const c = buildCloud(['coffee', 'coffee\u200b', 'co\u200bffee']);
    expect(c.words.find((w) => w.key === 'coffee')?.count).toBe(2);
    expect(c.distinct).toBe(2);
  });

  it('counts a prototype-named word as a word and leaves the prototype alone', () => {
    const c = buildCloud(['__proto__', 'constructor', 'toString', '__proto__', 'hasOwnProperty']);
    expect(c.words[0]).toMatchObject({ key: 'proto', count: 2 });
    expect(c.distinct).toBe(4);
    expect(({} as Record<string, unknown>).count).toBeUndefined();
  });

  it('counts a sender named __proto__ once per word and marks it mine', () => {
    const entries = [
      { text: 'a', by: '__proto__' },
      { text: 'A', by: '__proto__' },
      { text: 'a', by: 'constructor' },
    ];
    const c = buildCloud(entries, { viewer: '__proto__' });
    expect(c.words).toHaveLength(1);
    expect(c.words[0]).toMatchObject({ count: 2, mine: true });
  });

  it('cannot forge a second vote with a separator inside the sender name', () => {
    const c = buildCloud([
      { text: 'x', by: 'a\u0000b' },
      { text: 'x', by: 'a' },
      { text: 'x', by: 'a\u0000b' },
    ]);
    expect(c.words[0]?.count).toBe(2);
  });

  it('counts a repeated or forged id once, even across different words', () => {
    const c = buildCloud([
      { text: 'a', id: '1' },
      { text: 'a', id: '1' },
      { text: 'b', id: '1' },
      { text: 'b', id: '__proto__' },
      { text: 'c', id: '__proto__' },
    ]);
    expect(c.total).toBe(2);
    expect(keys(c)).toEqual(['a', 'b']);
  });

  it('keeps every step in range and finite for NaN, Infinity and negative steps', () => {
    for (const steps of [NaN, Infinity, -Infinity, -3, 0, 0.5, '9' as never]) {
      const c = buildCloud(['a', 'a', 'a', 'b', 'b', 'c'], { steps });
      for (const w of c.words) {
        expect(Number.isInteger(w.step)).toBe(true);
        expect(w.step).toBeGreaterThanOrEqual(1);
      }
    }
    const def = buildCloud(['a', 'a', 'a', 'b', 'b', 'c'], { steps: NaN }).words.map((w) => w.step);
    expect(def).toEqual(buildCloud(['a', 'a', 'a', 'b', 'b', 'c']).words.map((w) => w.step));
  });

  it('keeps the largest and smallest word on the end steps', () => {
    const c = buildCloud(['a', 'a', 'a', 'a', 'b', 'b', 'c'], { steps: 5 });
    expect(c.words.map((w) => w.step)).toEqual([5, 3, 1]);
  });

  it('holds max to a whole, non-negative cut', () => {
    const entries = ['a', 'b', 'c'];
    expect(buildCloud(entries, { max: NaN }).words).toHaveLength(0);
    expect(buildCloud(entries, { max: -5 }).words).toHaveLength(0);
    expect(buildCloud(entries, { max: Infinity }).words).toHaveLength(3);
    expect(buildCloud(entries, { max: 1 })).toMatchObject({ total: 3, distinct: 3 });
  });

  it('has shares that never pass 1 together', () => {
    const c = buildCloud(Array.from({ length: 200 }, (_, i) => `w${i % 37}`));
    const sum = c.words.reduce((s, w) => s + w.share, 0);
    expect(sum).toBeGreaterThan(0.99);
    expect(sum).toBeLessThanOrEqual(1 + 1e-9);
  });

  it('puts an NaN, infinite or fractional size in no slots instead of throwing', () => {
    expect(centerOut(NaN)).toEqual([]);
    expect(centerOut(Infinity)).toEqual([]);
    expect(centerOut(-4)).toEqual([]);
    expect(cloudOrder(Infinity)).toEqual([]);
    expect(cloudOrder(NaN)).toEqual([]);
    expect(cloudOrder(-1)).toEqual([]);
    expect(cloudOrder(2.5)).toHaveLength(2);
  });

  it('gives every rank one unique, finite slot whatever `middle` is', () => {
    for (const middle of [undefined, NaN, -3, 0, 1.5, 99, Infinity, -Infinity]) {
      const places = cloudOrder(9, middle);
      expect(places).toHaveLength(9);
      const slots = places.map((p) => p.order);
      expect(slots.every((o) => Number.isInteger(o))).toBe(true);
      expect(new Set(slots).size).toBe(9);
    }
  });

  it('puts nothing on the middle band for a zero or negative `middle`', () => {
    for (const middle of [0, -2, -Infinity, 0.9]) {
      expect(cloudOrder(4, middle).map((p) => p.band)).toEqual(['above', 'below', 'above', 'below']);
    }
  });

  it('sizes the default middle band at a third, between 1 and 7', () => {
    const middles = (n: number) => cloudOrder(n).filter((p) => p.band === 'middle').length;
    expect([middles(1), middles(2), middles(3), middles(4), middles(21), middles(30)]).toEqual([1, 1, 1, 2, 7, 7]);
  });
});
