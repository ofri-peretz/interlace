/**
 * Quadrant model against hostile input: a non-array point list, a grid size that is huge or not a
 * number, points that are not objects, and a non-finite nudge step.
 */
import { describe, expect, it } from 'vitest';
import {
  cellOf,
  cleanPoints,
  nudgePoint,
  quadrantShift,
  summarizeQuadrant,
} from '../src/games/quadrant-model.js';

const bad = (v: unknown) => v as never;

describe('quadrant-model hostile input', () => {
  it('treats a non-array point list as empty', () => {
    for (const v of [null, undefined, 5, 'abc', {}, { length: 3 }]) {
      expect(cleanPoints(bad(v))).toEqual([]);
      expect(summarizeQuadrant(bad(v)).count).toBe(0);
      expect(quadrantShift(bad(v), [{ x: 1, y: 1 }])).toBeNull();
    }
  });

  it('drops points that are not objects or carry non-numbers', () => {
    const pts = [1, 'x', null, undefined, [], { x: '5', y: 5 }, { x: NaN, y: 1 }, { x: Infinity, y: 1 }, { x: 10, y: 20 }];
    expect(cleanPoints(bad(pts))).toEqual([{ x: 10, y: 20 }]);
  });

  it('does not hang or throw on a huge grid', () => {
    for (const cells of [1e9, Infinity, 2 ** 32]) {
      const s = summarizeQuadrant([{ x: 99, y: 99 }], { cells });
      expect(s.cells.length).toBeLessThanOrEqual(100);
      expect(s.count).toBe(1);
      expect(s.peak).toBe(1);
    }
  }, 2000);

  it('falls back to the default grid for NaN or non-number sizes', () => {
    for (const cells of [NaN, 'big', null, {}]) {
      const s = summarizeQuadrant([{ x: 99, y: 99 }], { cells: bad(cells) });
      expect(s.cells).toHaveLength(10);
      expect(s.peak).toBe(1);
    }
    expect(summarizeQuadrant([], bad(null)).cells).toHaveLength(10);
  });

  it('keeps cellOf inside the grid for hostile sizes', () => {
    expect(cellOf({ x: 100, y: 100 }, NaN)).toEqual([0, 9]);
    expect(cellOf({ x: 100, y: 0 }, Infinity)).toEqual([99, 99]);
  });

  it('keeps a dot on the grid for a non-finite step or a non-object dot', () => {
    expect(nudgePoint({ x: 10, y: 10 }, 'ArrowRight', NaN)).toEqual({ x: 15, y: 10 });
    expect(nudgePoint({ x: 10, y: 10 }, 'ArrowUp', Infinity)).toEqual({ x: 10, y: 15 });
    expect(nudgePoint(bad(null), 'Home')).toEqual({ x: 0, y: 50 });
    expect(nudgePoint({ x: NaN, y: 10 }, 'ArrowUp')).toEqual({ x: 50, y: 15 });
    expect(nudgePoint({ x: 10, y: 10 }, 'ArrowRight', bad('7'))).toEqual({ x: 15, y: 10 });
    expect(nudgePoint({ x: 10, y: 10 }, 'ArrowRight', 10)).toEqual({ x: 20, y: 10 });
    expect(nudgePoint({ x: 1, y: 1 }, bad(7))).toBeNull();
  });

  it('keeps an ordinary room unchanged', () => {
    const s = summarizeQuadrant([{ x: 10, y: 90 }, { x: 20, y: 80 }, { x: 90, y: 10 }]);
    expect(s.most).toBe('top-start');
    expect(s.cells).toHaveLength(10);
    expect(nudgePoint({ x: 10, y: 10 }, 'ArrowRight')).toEqual({ x: 15, y: 10 });
  });
});
