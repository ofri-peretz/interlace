/**
 * Prediction model against a hostile or malformed shared state: a prize that overflows, picks or
 * options that are not the shapes the room writes, ids named like object internals.
 */
import { describe, expect, it } from 'vitest';
import { predictionPoints, settlePredictions } from '../src/games/prediction-model.js';

const bad = (v: unknown) => v as never;

describe('prediction-model hostile state', () => {
  it('holds a right call to 1000000 points however large the prize is', () => {
    expect(predictionPoints(1, { points: 1e308 })).toBe(1_000_000);
    expect(predictionPoints(1, { points: Number.MAX_VALUE, reward: 'bold' })).toBe(1_000_000);
    expect(predictionPoints(0, { points: 1e308, reward: 'bold' })).toBe(2_000_000);
    expect(Number.isFinite(predictionPoints(0, { points: Infinity, reward: 'bold' }))).toBe(true);
  });

  it('pays the prize exactly at the 1000000 ceiling and one point over it as the ceiling', () => {
    expect(predictionPoints(1, { points: 1_000_000 })).toBe(1_000_000);
    expect(predictionPoints(1, { points: 999_999 })).toBe(999_999);
    expect(predictionPoints(1, { points: 1_000_001 })).toBe(1_000_000);
    expect(predictionPoints(0.5, { points: 1_000_000, reward: 'bold' })).toBe(1_500_000);
  });

  it('pays nothing for a prize that is not a positive number', () => {
    for (const points of [NaN, -Infinity, -5, 0]) {
      expect(predictionPoints(1, { points })).toBe(0);
    }
  });

  it('settles a room whose picks are missing or not a record', () => {
    for (const picks of [null, undefined, 7, 'x']) {
      const r = settlePredictions(bad(picks), ['a', 'b'], 'a');
      expect(r.total).toBe(0);
      expect(r.counts).toEqual({ a: 0, b: 0 });
      expect(r.winners).toEqual([]);
      expect(r.share).toBe(0);
    }
  });

  it('settles a room whose option list is missing or not a list', () => {
    for (const ids of [null, undefined, 'abc', { length: 2 }]) {
      const r = settlePredictions({ ann: 'a' }, bad(ids), 'a');
      expect(r.total).toBe(0);
      expect(r.counts).toEqual({});
      expect(r.outcome).toBeNull();
    }
  });

  it('drops picks that are not option ids', () => {
    const r = settlePredictions(
      bad({ ann: 'a', bo: 1, cy: null, dee: ['a'], eve: { id: 'a' }, fay: 'toString' }),
      ['a', 'b'],
      'a',
    );
    expect(r.total).toBe(1);
    expect(r.winners).toEqual(['ann']);
    expect(Object.keys(r.points)).toEqual(['ann']);
  });

  it('keeps __proto__ and constructor as plain option and player ids', () => {
    const picks = JSON.parse('{"__proto__":"__proto__","constructor":"constructor","x":"a"}');
    const r = settlePredictions(picks, ['__proto__', 'constructor', 'a'], '__proto__');
    expect(r.total).toBe(3);
    expect(r.winners).toEqual(['__proto__']);
    expect(Object.getPrototypeOf(r.counts)).toBe(Object.prototype);
    expect(r.counts.constructor).toBe(1);
    expect(r.points.__proto__).toBe(500);
    expect(Object.getPrototypeOf(r.points)).toBe(Object.prototype);
  });

  it('settles with an outcome that is not one of the options as nobody scoring', () => {
    for (const outcome of [bad(5), bad(['a']), bad({}), 'zzz', '', null, undefined]) {
      const r = settlePredictions({ ann: 'a' }, ['a'], outcome);
      expect(r.outcome).toBeNull();
      expect(r.winners).toEqual([]);
      expect(r.points).toEqual({ ann: 0 });
    }
  });

  it('drops options that are not ids, so a missing outcome never settles on one', () => {
    const r = settlePredictions(bad({ ann: undefined, bo: null, cy: 7 }), bad([undefined, null, 7]), undefined);
    expect(r.counts).toEqual({});
    expect(r.total).toBe(0);
    expect(r.outcome).toBeNull();
    expect(r.winners).toEqual([]);
  });

  it('gives a lone right caller the whole room as its share', () => {
    const r = settlePredictions({ ann: 'a' }, ['a', 'b'], 'a', { reward: 'bold' });
    expect(r.total).toBe(1);
    expect(r.share).toBe(1);
    expect(r.points).toEqual({ ann: 500 });
  });

  it('pays nothing for a negative or zero prize and keeps a prize of one point', () => {
    expect(predictionPoints(1, { points: -1 })).toBe(0);
    expect(predictionPoints(1, { points: 0 })).toBe(0);
    expect(predictionPoints(1, { points: 1 })).toBe(1);
  });
});
