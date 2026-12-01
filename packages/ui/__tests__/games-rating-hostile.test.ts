/**
 * Rating model against a hostile or malformed scale from the host config: an infinite bound,
 * a range so wide the step list is huge, values that are not numbers.
 */
import { describe, expect, it } from 'vitest';
import { cleanRatings, ratingShift, ratingSteps, summarizeRatings } from '../src/games/rating-model.js';

describe('rating-model hostile scale', () => {
  it('does not hang on an infinite max', () => {
    expect(ratingSteps({ max: Infinity }).length).toBeLessThanOrEqual(1000);
    expect(ratingSteps({ max: Infinity })[0]).toBe(1);
  }, 2000);

  it('does not hang on an infinite min', () => {
    expect(ratingSteps({ min: -Infinity }).length).toBeLessThanOrEqual(1000);
  }, 2000);

  it('does not hang on both bounds infinite', () => {
    expect(ratingSteps({ min: -Infinity, max: Infinity }).length).toBeLessThanOrEqual(1000);
  }, 2000);

  it('caps a range so wide the list would be huge', () => {
    expect(ratingSteps({ min: 0, max: 1e9 }).length).toBeLessThanOrEqual(1000);
  }, 2000);

  it('summarizes with an infinite scale without hanging', () => {
    const s = summarizeRatings([1, 2, 3], { max: Infinity });
    expect(s.counts.length).toBeLessThanOrEqual(1000);
    expect(s.count).toBe(3);
  }, 2000);

  it('cleans against the capped scale', () => {
    expect(cleanRatings([1, 5, 2000], { max: Infinity })).toEqual([1, 5]);
  });

  it('keeps an ordinary scale unchanged', () => {
    expect(ratingSteps()).toEqual([1, 2, 3, 4, 5]);
    expect(ratingSteps({ min: 0, max: 10 })).toHaveLength(11);
  });

  it('falls back to the default bound for NaN, and gives no steps for min above max', () => {
    expect(ratingSteps({ min: NaN })).toEqual([1, 2, 3, 4, 5]);
    expect(ratingSteps({ max: NaN })).toEqual([1, 2, 3, 4, 5]);
    expect(ratingSteps({ min: 5, max: 1 })).toEqual([]);
  });

  it('drops values that are not whole steps on the scale', () => {
    expect(cleanRatings([NaN, Infinity, -Infinity, 1.5, 0, 6, 3])).toEqual([3]);
  });

  it('has no mean, median or shift when nothing is valid', () => {
    const s = summarizeRatings([NaN, Infinity, 99]);
    expect(s).toMatchObject({ count: 0, mean: null, median: null, recommend: null });
    expect(ratingShift([NaN], [3])).toBeNull();
  });
});
