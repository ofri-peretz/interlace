/**
 * Two host moves write a longer slice than they read: a check-in close writes `"open":false` (one character
 * longer than `"open":true`) and a corners call writes a corner id where `null` stood. The room refuses a slice
 * over `MAX_SHARED_SIZE`, so a room the players who left had filled to the limit refused the host's move as full.
 * Such a move lets what players no longer in the room hold go, and only when it would not fit.
 */
import { describe, expect, it } from 'vitest';

import { CHECK_IN_KEY, checkInActivity } from '../src/games/check-in-model.js';
import { CORNERS_KEY, cornersActivity } from '../src/games/debate-corners-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type ActivityReducer, type RoomState } from '../src/games/room-model.js';

const CALLED = 'c'.repeat(24);
const corners = [{ id: CALLED, label: 'Agree' }, { id: 'b', label: 'Disagree' }];

interface Case {
  name: string;
  key: string;
  activity: ActivityReducer;
  action: Record<string, unknown>;
  /** The slice as the room stores it: ann's own entry, then one per filler key (players who left); `after` is the state once the move lands. */
  build: (keys: string[], after: boolean) => unknown;
  /** The ids the slice holds after the move. */
  held: (slice: any) => string[];
  /** What the move changed in the slice. */
  changed: (slice: any) => unknown;
  expected: unknown;
}

const cases: Case[] = [
  {
    name: 'check-in close',
    key: CHECK_IN_KEY,
    activity: checkInActivity,
    action: { type: 'open', on: false },
    build: (keys, after) => ({
      moods: [{ id: 'good', label: 'Good', value: 1 }, { id: 'low', label: 'Low', value: -1 }],
      rounds: ['start'],
      picks: { start: { ann: 'good', ...Object.fromEntries(keys.map((k) => [k, 'good'])) } },
      open: !after,
    }),
    held: (s) => Object.keys(s.picks.start),
    changed: (s) => s.open,
    expected: false,
  },
  {
    name: 'corners call',
    key: CORNERS_KEY,
    activity: cornersActivity,
    action: { type: 'call', corner: CALLED },
    build: (keys, after) => ({
      statement: 'S',
      corners,
      picks: { ann: 'b', ...Object.fromEntries(keys.map((k) => [k, 'b'])) },
      open: true,
      speaking: after ? CALLED : null,
    }),
    held: (s) => Object.keys(s.picks),
    changed: (s) => s.speaking,
    expected: CALLED,
  },
];

/** Filler keys (players who left) that make the slice, once the move lands, exactly `target` long. */
function fillers(c: Case, target: number): string[] {
  const key = (i: number, len: number) => `${String(i).padStart(4, '0')}-`.padEnd(len, 'g');
  for (let n = Math.floor(target / 60); n >= 0; n--) {
    const keys = Array.from({ length: n }, (_, i) => key(i, 64));
    // Too many long keys already: the shortest last one would overshoot.
    if (JSON.stringify(c.build([...keys, key(n, 6)], true)).length > target) continue;
    for (let len = 6; len <= 64; len++) {
      const all = [...keys, key(n, len)];
      if (JSON.stringify(c.build(all, true)).length === target) return all;
    }
  }
  throw new Error('no fit');
}

function roomLanding(c: Case, target: number): RoomState {
  const settings = { activities: { [c.key]: c.activity } };
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  return { ...r, shared: { [c.key]: c.build(fillers(c, target), false) } };
}

describe.each(cases)('the host move at the room size limit: $name', (c) => {
  const settings = { activities: { [c.key]: c.activity } };
  const move = { type: 'submit', playerId: 'host', id: 'c1', key: c.key, action: c.action, at: 5000 } as never;
  const slice = (r: RoomState) => (r.shared as Record<string, any>)[c.key];

  it('lets the host move when players who left fill the room', () => {
    const r = roomLanding(c, MAX_SHARED_SIZE + 1);
    expect(JSON.stringify(slice(r)).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, move, 'host', settings)).toBeNull();
    const after = applyRoomEvent(r, move, 'host', settings);
    expect(c.changed(slice(after))).toEqual(c.expected);
    expect(c.held(slice(after))).toEqual(['ann']);
    expect(JSON.stringify(slice(after)).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
  });

  it('drops nothing when the move lands exactly on the limit', () => {
    const r = roomLanding(c, MAX_SHARED_SIZE);
    const after = applyRoomEvent(r, move, 'host', settings);
    expect(c.changed(slice(after))).toEqual(c.expected);
    expect(c.held(slice(after))).toEqual(c.held(slice(r)));
    expect(JSON.stringify(slice(after)).length).toBe(MAX_SHARED_SIZE);
  });
});

describe('calling a corner the room does not hold', () => {
  const settings = { activities: { [CORNERS_KEY]: cornersActivity } };
  const call = (corner: unknown, id = 'c2') => ({ type: 'submit', playerId: 'host', id, key: CORNERS_KEY, action: { type: 'call', corner }, at: 5000 }) as never;
  const room = () => {
    let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
    r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
    return applyRoomEvent(r, { type: 'submit', playerId: 'host', id: 's', key: CORNERS_KEY, action: { type: 'start', statement: 'S', corners }, at: 1 } as never, 'host', settings);
  };

  it.each([['one longer than any id', `${CALLED}c`], ['unknown', 'zzz'], ['not a string', 7], ['empty', '']])('refuses a corner that is %s', (_, corner) => {
    expect(rejectRoomEvent(room(), call(corner), 'host', settings)).toBe('bad-action');
  });

  it('calls a corner with the longest id and clears the call with null', () => {
    const called = applyRoomEvent(room(), call(CALLED), 'host', settings);
    expect((called.shared as Record<string, any>)[CORNERS_KEY].speaking).toBe(CALLED);
    expect((applyRoomEvent(called, call(null, 'c3'), 'host', settings).shared as Record<string, any>)[CORNERS_KEY].speaking).toBeNull();
  });
});
