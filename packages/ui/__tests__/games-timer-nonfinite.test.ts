/**
 * A timer length that is not a finite number (an emptied field is NaN) must not become an end time
 * of NaN or Infinity: JSON turns both into null, so the room would silently lose its timer.
 */
import { describe, expect, it } from 'vitest';

import { extendBreakouts, openBreakouts, reopenBreakouts, recallBreakouts } from '../src/games/breakout-model.js';
import { extendPairs, startPairs } from '../src/games/pair-model.js';
import type { RoomPlayer } from '../src/games/room-model.js';

const players = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, connected: true }) as unknown as RoomPlayer);

describe('non-finite timer lengths', () => {
  it.each([Number.NaN, Infinity])('opens breakouts with %s seconds as no timer', (seconds) => {
    const s = openBreakouts(players, { now: 1000, seconds });
    expect(s?.endsAt).toBeNull();
  });

  it.each([Number.NaN, Infinity])('reopens breakouts with %s seconds as no timer', (seconds) => {
    const open = openBreakouts(players, { now: 1000 }) as NonNullable<ReturnType<typeof openBreakouts>>;
    expect(reopenBreakouts(recallBreakouts(open, 2000), 3000, seconds).endsAt).toBeNull();
  });

  it('ignores an extension of Infinity', () => {
    const open = openBreakouts(players, { now: 1000, seconds: 60 }) as NonNullable<ReturnType<typeof openBreakouts>>;
    expect(extendBreakouts(open, Infinity, 2000)).toBe(open);
    expect(extendBreakouts(open, Infinity, 2000).endsAt).toBe(61000);
  });

  it.each([Number.NaN, Infinity])('starts pairs with %s seconds as no timer', (seconds) => {
    const s = startPairs(players, ['q'], { now: 1000, seconds });
    expect(s?.endsAt).toBeNull();
  });

  it('ignores a pair extension of Infinity', () => {
    const s = startPairs(players, ['q'], { now: 1000, seconds: 60 }) as NonNullable<ReturnType<typeof startPairs>>;
    expect(extendPairs(s, Infinity, 2000)).toBe(s);
  });
});
