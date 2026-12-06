/**
 * Points model against hostile or malformed room state: splits that are null or not objects,
 * non-finite or nonsense rules from the host, duplicate option ids, prototype keys, NaN nudges.
 */
import { describe, expect, it } from 'vitest';
import { checkSplit, nudge, spentOf, totalPoints } from '../src/games/points-model.js';

const OPTS = ['a', 'b', 'c'];

describe('points-model hostile splits', () => {
  it('refuses a split that is not an object', () => {
    for (const bad of [null, undefined, 7, 'a', true, ['a'], [10]]) {
      expect(checkSplit(bad as never, OPTS)).toEqual({ ok: false, reason: 'unknown-option' });
    }
  });

  it('does not let one null split break the room totals', () => {
    const r = totalPoints(
      { p1: null, p2: { a: 100 }, p3: 'x', p4: [1] } as never,
      OPTS,
    );
    expect(r.people).toBe(1);
    expect(r.totals[0]).toMatchObject({ id: 'a', points: 100, backers: 1, share: 1 });
  });

  it('returns an empty room for non-object splits', () => {
    expect(totalPoints(null as never, OPTS).people).toBe(0);
    expect(totalPoints(undefined as never, OPTS).totals.map((t) => t.points)).toEqual([0, 0, 0]);
  });

  it('refuses NaN, Infinity and string amounts', () => {
    expect(checkSplit({ a: NaN }, OPTS, { partial: true }).ok).toBe(false);
    expect(checkSplit({ a: Infinity }, OPTS, { partial: true }).ok).toBe(false);
    expect(checkSplit({ a: '100' } as never, OPTS).ok).toBe(false);
    expect(checkSplit({ a: null } as never, OPTS, { partial: true }).ok).toBe(false);
  });

  it('refuses an amount so large the sum overflows', () => {
    expect(checkSplit({ a: 1e308, b: 1e308 }, OPTS).ok).toBe(false);
  });

  it('ignores prototype keys that arrive from JSON', () => {
    const forged = JSON.parse('{"__proto__": 100}');
    expect(checkSplit(forged, OPTS).ok).toBe(false);
    expect(checkSplit(JSON.parse('{"constructor": 100}'), OPTS).ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('accepts an option that is named like a prototype key', () => {
    const r = totalPoints({ p: { constructor: 60, toString: 40 } }, ['constructor', 'toString']);
    expect(r.people).toBe(1);
    expect(r.totals.map((t) => t.points)).toEqual([60, 40]);
  });

  it('spentOf ignores non-numbers and non-objects', () => {
    expect(spentOf(null as never)).toBe(0);
    expect(spentOf({ a: 10, b: NaN, c: 'x' } as never)).toBe(10);
  });
});

describe('points-model hostile rules', () => {
  it('falls back for a NaN or negative budget instead of accepting anything', () => {
    expect(checkSplit({ a: 50 }, OPTS, { budget: NaN }).ok).toBe(false);
    expect(checkSplit({ a: 100 }, OPTS, { budget: NaN }).ok).toBe(true);
    expect(checkSplit({ a: 100 }, OPTS, { budget: -5 }).ok).toBe(true);
    expect(checkSplit({ a: 100 }, OPTS, { budget: Infinity }).ok).toBe(true);
  });

  it('keeps a zero budget (an empty split is valid)', () => {
    expect(checkSplit({}, OPTS, { budget: 0 }).ok).toBe(true);
    expect(checkSplit({ a: 10 }, OPTS, { budget: 0 })).toEqual({ ok: false, reason: 'over-budget' });
  });

  it('falls back for a zero, negative or NaN step', () => {
    for (const step of [0, -10, NaN, Infinity]) {
      expect(checkSplit({ a: 100 }, OPTS, { step }).ok).toBe(true);
      expect(checkSplit({ a: 95, b: 5 }, OPTS, { step }).ok).toBe(false);
    }
  });
});

describe('points-model duplicate options', () => {
  it('lists each option once and counts it once', () => {
    const r = totalPoints({ p: { a: 100 } }, ['a', 'a', 'b']);
    expect(r.totals.map((t) => t.id)).toEqual(['a', 'b']);
    expect(r.totals[0]?.points).toBe(100);
  });

  it('survives non-array options', () => {
    expect(totalPoints({ p: { a: 100 } }, null as never).totals).toEqual([]);
    expect(checkSplit({ a: 100 }, undefined as never)).toEqual({ ok: false, reason: 'unknown-option' });
  });

  it('does not invent a known option when options are not an array', () => {
    expect(checkSplit({ 'Stryker was here': 100 }, null as never)).toEqual({
      ok: false,
      reason: 'unknown-option',
    });
  });
});

describe('points-model nudge hostile input', () => {
  it('ignores a NaN or infinite delta', () => {
    expect(nudge({ a: 10 }, 'a', NaN)).toEqual({ a: 10 });
    expect(nudge({ a: 10 }, 'a', Infinity)).toEqual({ a: 10 });
    expect(nudge({ a: 10 }, 'a', -Infinity)).toEqual({ a: 10 });
  });

  it('survives a null split', () => {
    expect(nudge(null as never, 'a', 10)).toEqual({ a: 10 });
  });

  it('survives a NaN budget', () => {
    expect(nudge({ a: 10 }, 'a', 10, { budget: NaN })).toEqual({ a: 20 });
  });

  it('keeps an ordinary nudge unchanged', () => {
    expect(nudge({ a: 90 }, 'a', 30)).toEqual({ a: 100 });
    expect(nudge({ a: 10 }, 'a', -30)).toEqual({ a: 0 });
  });

  it('totals nothing when the options are not an array', () => {
    expect(totalPoints({}, null as never)).toEqual({ totals: [], people: 0 });
  });
});
