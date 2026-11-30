/**
 * A check-in keeps a pick for everyone who ever chose a mood, in every round, including players who left
 * and never came back (a phone that rejoins gets a new id). Over a long session those picks reach the
 * room's size limit, after which the room refuses every `pick` as full. The picks of players no longer in
 * the room are shown nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { CHECK_IN_KEY, checkInActivity, readCheckIn } from '../src/games/check-in-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [CHECK_IN_KEY]: checkInActivity } };
const gone = (i: number) => `${String(i).padStart(4, '0')}-${'g'.repeat(59)}`;

const roomWith = (departed: number, fill = true): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  r = applyRoomEvent(r, { type: 'submit', playerId: 'host', id: 's', key: CHECK_IN_KEY, action: { type: 'start' }, at: 1 } as never, 'host', settings);
  const slice = (r.shared as Record<string, { picks: { start: Record<string, string> } }>)[CHECK_IN_KEY]!;
  const own = slice.picks.start;
  for (let i = 0; i < departed; i++) own[gone(i)] = 'good';
  // Short-id picks top it up to the limit, so ann's own pick is what tips it over.
  for (let i = 0; fill && JSON.stringify(slice).length < MAX_SHARED_SIZE - 3; i++) own[`s${i}`] = 'low';
  return { ...r, shared: { [CHECK_IN_KEY]: slice } };
};
const pick = { type: 'submit', playerId: 'ann', id: 'm1', key: CHECK_IN_KEY, action: { type: 'pick', mood: 'good' }, at: 5000 } as never;

describe('a check-in at the room size limit', () => {
  it('lets a player pick when departed players fill the room', () => {
    const r = roomWith(800);
    expect(rejectRoomEvent(r, pick, 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, pick, 'ann', settings);
    expect(Object.keys(readCheckIn(after)?.picks.start ?? {})).toEqual(['ann']);
  });

  it('lets the host ask the next round when departed players fill the room', () => {
    const r = roomWith(800);
    const next = { type: 'submit', playerId: 'host', id: 'm2', key: CHECK_IN_KEY, action: { type: 'round', id: 'after' }, at: 6000 } as never;
    expect(rejectRoomEvent(r, next, 'host', settings)).toBeNull();
    expect(readCheckIn(applyRoomEvent(r, next, 'host', settings))?.rounds).toEqual(['start', 'after']);
  });

  it('keeps every pick when the room has space', () => {
    const after = applyRoomEvent(roomWith(10, false), pick, 'ann', settings);
    expect(Object.keys((after.shared as Record<string, { picks: { start: object } }>)[CHECK_IN_KEY]!.picks.start)).toHaveLength(11);
  });
});
