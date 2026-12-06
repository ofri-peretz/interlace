/**
 * Quiz scoring and the reactions/hands model against hostile or malformed input: a forged budget,
 * clocks that are NaN or Infinity, null entries, duplicate kinds, huge lists, ids with invisible characters.
 */
import { describe, expect, it } from 'vitest';
import { scoreAnswer } from '../src/games/quiz-model.js';
import {
  allowReaction, applyHandEvent, createHands, placeInLine, tallyReactions,
} from '../src/games/reactions-model.js';

const any = (v: unknown) => v as never;
const ZW = '\u200b';

describe('quiz-model hostile input', () => {
  it('never scores NaN or Infinity, whatever the clock or options hold', () => {
    for (const bad of [NaN, Infinity, -Infinity, -5]) {
      for (const input of [
        { choice: 'a', elapsedMs: bad, limitMs: 1000 },
        { choice: 'a', elapsedMs: 100, limitMs: bad },
      ]) {
        const r = scoreAnswer(input, 'a');
        expect(Number.isFinite(r.points)).toBe(true);
        expect(r.points).toBeGreaterThanOrEqual(0);
        expect(r.points).toBeLessThanOrEqual(1000);
      }
    }
  });

  it('falls back to the defaults for a maxPoints or speedShare that is not a usable number', () => {
    for (const bad of [NaN, Infinity, -Infinity, null, '5', {}]) {
      expect(scoreAnswer({ choice: 'a', elapsedMs: 0, limitMs: 1000 }, 'a', any({ speedShare: bad })).points).toBe(1000);
      expect(scoreAnswer({ choice: 'a', elapsedMs: 500, limitMs: 1000 }, 'a', any({ speedShare: bad })).points).toBe(750);
    }
    for (const bad of [NaN, Infinity, -Infinity, -1, null, '5', {}]) {
      expect(scoreAnswer({ choice: 'a' }, 'a', any({ maxPoints: bad })).points).toBe(1000);
    }
    expect(scoreAnswer({ choice: 'a' }, 'a', { maxPoints: 0 }).points).toBe(0);
  });

  it('scores a choice that is not a string, or has an invisible character, as wrong', () => {
    for (const choice of [undefined, 42, NaN, {}, [], true, `a${ZW}`, ` a`]) {
      const r = scoreAnswer(any({ choice, elapsedMs: 1, limitMs: 1000 }), 'a');
      expect(r.outcome).not.toBe('correct');
      expect(r.points).toBe(0);
    }
    expect(scoreAnswer({ choice: null }, 'a').outcome).toBe('timeout');
    expect(scoreAnswer({ choice: '__proto__' }, '__proto__').outcome).toBe('correct');
  });

  it('keeps a forged elapsed time inside the share of the points that depends on speed', () => {
    expect(scoreAnswer({ choice: 'a', elapsedMs: -1e9, limitMs: 1000 }, 'a').points).toBe(1000);
    expect(scoreAnswer({ choice: 'a', elapsedMs: 1e9, limitMs: 1000 }, 'a').points).toBe(500);
  });
});

describe('quiz-model time limits', () => {
  it('treats a limit that is zero or not a number as no limit, and a limit under 1 ms as a limit', () => {
    for (const limitMs of [0, -1, '5', null, true]) {
      const r = scoreAnswer(any({ choice: 'a', elapsedMs: 5, limitMs }), 'a');
      expect(r).toMatchObject({ points: 1000, timed: false });
    }
    expect(scoreAnswer({ choice: 'a', elapsedMs: 0.5, limitMs: 0.5 }, 'a')).toMatchObject({ points: 500, timed: true });
    expect(scoreAnswer(any({ choice: 'a', elapsedMs: '5', limitMs: 10 }), 'a')).toMatchObject({ points: 500, timed: false });
  });
});

describe('reactions-model hostile input', () => {
  it('allows six reactions in three seconds by default, and the window ends at 3000 ms', () => {
    let budget = {};
    for (let at = 0; at < 6; at++) {
      const r = allowReaction(budget, 'p', at);
      expect(r.ok).toBe(true);
      budget = r.budget;
    }
    expect(allowReaction(budget, 'p', 6).ok).toBe(false);
    expect(allowReaction(budget, 'p', 2999).ok).toBe(false);
    expect(allowReaction(budget, 'p', 3000).ok).toBe(true);
  });

  it('keeps other people and only the live times in the budget of a refused reaction', () => {
    const r = allowReaction({ p: [1, 2], q: [7] }, 'p', 3001, { perWindow: 1, windowMs: 3000 });
    expect(r.ok).toBe(false);
    expect(r.budget).toEqual({ p: [2], q: [7] });
  });

  it('refuses a reaction whose time is not a finite number, and spends no budget on it', () => {
    for (const at of [NaN, Infinity, -Infinity]) {
      const r = allowReaction({}, 'p', at);
      expect(r.ok).toBe(false);
      expect(r.budget).toEqual({});
    }
  });

  it('reads a forged budget without throwing, ignoring entries that are not times', () => {
    for (const mine of [5, 'abc', {}, true, null]) {
      expect(allowReaction(any({ p: mine }), 'p', 100, { perWindow: 1 }).ok).toBe(true);
    }
    const forged = any({ p: [null, '99', {}, [], NaN, true, 99] });
    const r = allowReaction(forged, 'p', 100, { perWindow: 2 });
    expect(r.ok).toBe(true);
    expect(r.budget.p).toEqual([99, 100]);
    expect(allowReaction(any({ p: [null, '99', {}, true] }), 'p', 100, { perWindow: 1 }).ok).toBe(true);
  });

  it('survives a budget that is not an object', () => {
    for (const budget of [null, undefined, 5, 'x']) {
      expect(allowReaction(any(budget), 'p', 1).ok).toBe(true);
    }
  });

  it('keeps a huge forged budget bounded by the window', () => {
    const times = Array.from({ length: 100000 }, (_, i) => i);
    const r = allowReaction({ p: times }, 'p', 200000, { perWindow: 6, windowMs: 3000 });
    expect(r.ok).toBe(true);
    expect(r.budget.p).toEqual([200000]);
  });

  it('treats __proto__, constructor and ids with invisible characters as separate people', () => {
    let budget = {};
    for (const by of ['__proto__', 'constructor', 'toString', 'a', `a${ZW}`]) {
      const r = allowReaction(budget, by, 10, { perWindow: 1 });
      expect(r.ok).toBe(true);
      budget = r.budget;
    }
    expect(Object.keys(budget)).toEqual(['__proto__', 'constructor', 'toString', 'a', `a${ZW}`]);
    expect(allowReaction(budget, '__proto__', 11, { perWindow: 1 }).ok).toBe(false);
    expect(allowReaction({}, 'x', 1).budget).not.toHaveProperty('polluted');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('tallies past null and non-object entries, and a kind that is not a string', () => {
    const t = tallyReactions(['a', 'b'], any([null, undefined, 5, 'a', {}, { kind: 5 }, { kind: 'a' }, { kind: 'b' }, { kind: 'c' }]));
    expect(t).toEqual([{ kind: 'a', count: 1 }, { kind: 'b', count: 1 }]);
  });

  it('lists a kind once, however often it is listed', () => {
    const t = tallyReactions(['a', 'b', 'a'], [{ kind: 'a' }, { kind: 'a' }, { kind: 'b' }]);
    expect(t).toEqual([{ kind: 'a', count: 2 }, { kind: 'b', count: 1 }]);
  });

  it('counts __proto__ as a kind only when it is listed, and a huge list in one pass', () => {
    expect(tallyReactions(['x'], [{ kind: '__proto__' }, { kind: 'constructor' }])).toEqual([{ kind: 'x', count: 0 }]);
    expect(tallyReactions(['__proto__'], [{ kind: '__proto__' }])).toEqual([{ kind: '__proto__', count: 1 }]);
    const many = Array.from({ length: 200000 }, () => ({ kind: 'x' }));
    expect(tallyReactions(['x'], many)).toEqual([{ kind: 'x', count: 200000 }]);
  });
});

describe('raised hands hostile input', () => {
  it('keeps one hand per id, and ids with invisible characters apart', () => {
    let s = createHands();
    for (const by of ['a', 'a', `a${ZW}`, '__proto__', '__proto__', 'constructor']) {
      s = applyHandEvent(s, { type: 'raise', by, name: 'n', at: 1 });
    }
    expect(s.hands.map((h) => h.by)).toEqual(['a', `a${ZW}`, '__proto__', 'constructor']);
    expect(placeInLine(s, `a${ZW}`)).toBe(2);
    expect(placeInLine(s, 'toString')).toBeNull();
  });

  it('lowering a hand leaves the speaker as they were', () => {
    let s = createHands();
    for (const by of ['a', 'b']) s = applyHandEvent(s, { type: 'raise', by, name: by, at: 1 });
    s = applyHandEvent(s, { type: 'call', by: 'a' });
    s = applyHandEvent(s, { type: 'lower', by: 'b' });
    expect(s.hands).toEqual([]);
    expect(s.speaking?.by).toBe('a');
    expect(applyHandEvent(s, { type: 'lower', by: 'zzz' })).toBe(s);
  });

  it('calls nobody for an id that is not in line, and an empty line', () => {
    const s = applyHandEvent(createHands(), { type: 'raise', by: 'a', name: 'A', at: 1 });
    for (const by of [null, 5, `a${ZW}`, '__proto__', '']) {
      expect(applyHandEvent(s, { type: 'call', by: any(by) })).toBe(s);
    }
    expect(applyHandEvent(createHands(), { type: 'call' })).toEqual(createHands());
  });

  it('keeps first-come order across a huge queue, and lowers one hand in it', () => {
    let s = createHands();
    for (let i = 0; i < 3000; i++) s = applyHandEvent(s, { type: 'raise', by: `p${i}`, name: 'n', at: i });
    for (let i = 0; i < 3000; i++) s = applyHandEvent(s, { type: 'raise', by: `p${i}`, name: 'n', at: i });
    expect(s.hands).toHaveLength(3000);
    s = applyHandEvent(s, { type: 'lower', by: 'p0' });
    expect(applyHandEvent(s, { type: 'call' }).speaking?.by).toBe('p1');
    expect(placeInLine(s, 'p2999')).toBe(2999);
  });
});
