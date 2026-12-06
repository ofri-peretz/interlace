/**
 * Pin drop model against a hostile or malformed shared state: an answer off the picture,
 * an aspect that overflows, a score ceiling that is not a number of points.
 */
import { describe, expect, it } from 'vitest';
import { pinDistance, pinPoints, pinSpread } from '../src/games/pin-drop-model.js';

describe('pin-drop-model hostile state', () => {
  it('holds an answer to the picture, as it holds the pins', () => {
    const s = pinSpread([{ x: 100, y: 100 }], { answer: { x: 1e9, y: -1e9 } });
    expect(s.medianDistance).toBe(100);
    expect(s.onSpot).toBe(0);
  });

  it('counts a pin on the edge as on the spot for an answer past that edge', () => {
    const s = pinSpread([{ x: 100, y: 50 }], { answer: { x: 250, y: 50 } });
    expect(s.medianDistance).toBe(0);
    expect(s.onSpot).toBe(1);
  });

  it('keeps the median distance finite for an aspect that overflows', () => {
    const s = pinSpread([{ x: 0, y: 0 }], { answer: { x: 0, y: 100 }, aspect: 1e-300 });
    expect(Number.isFinite(s.medianDistance)).toBe(true);
    expect(s.medianDistance).toBe(10000);
  });

  it('bounds the aspect at 0.01 and 100', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 0, y: 50 };
    expect(pinDistance(a, b, 0.01)).toBe(5000);
    expect(pinDistance(a, b, 0.001)).toBe(5000);
    expect(pinDistance(a, b, 100)).toBe(0.5);
    expect(pinDistance(a, b, 1000)).toBe(0.5);
    expect(pinDistance(a, b, 2)).toBe(25);
  });

  it('scores nothing when the ceiling is not a finite number of points', () => {
    expect(pinPoints(0, { max: Infinity })).toBe(0);
    expect(pinPoints(10, { max: Infinity })).toBe(0);
    expect(pinPoints(0, { max: -Infinity })).toBe(0);
    expect(pinPoints(0, { max: NaN })).toBe(0);
    expect(pinPoints(0, { max: 1000 })).toBe(1000);
  });

  it('scores nothing for a ceiling of zero or less, and rounds a small one', () => {
    expect(pinPoints(0, { max: 0 })).toBe(0);
    expect(pinPoints(0, { max: -5 })).toBe(0);
    expect(pinPoints(10, { max: -5 })).toBe(0);
    expect(pinPoints(0, { max: 0.5 })).toBe(1);
    expect(pinPoints(0, { max: 1 })).toBe(1);
  });
});
