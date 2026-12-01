/**
 * The corners keep a pick for everyone who ever picked, including players who have left and never come
 * back (a phone that rejoins gets a new id). Over a long session those picks reach the room's size limit,
 * after which the room refuses every `pick` as full. The picks of players no longer in the room are
 * counted nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { CORNERS_KEY, cornersActivity, readCorners } from '../src/games/debate-corners-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [CORNERS_KEY]: cornersActivity } };
const gone = (i: number) => `${String(i).padStart(4, '0')}-${'g'.repeat(59)}`;
const corners = [{ id: 'a', label: 'Agree' }, { id: 'b', label: 'Disagree' }];

const roomWith = (departed: number, fill = true): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  const picks: Record<string, string> = Object.fromEntries(Array.from({ length: departed }, (_, i) => [gone(i), 'a']));
  const slice = { statement: 'S', corners, picks, open: true, speaking: null };
  for (let i = 0; fill && JSON.stringify(slice).length < MAX_SHARED_SIZE - 3; i++) picks[`s${i}`] = 'a';
  return { ...r, shared: { [CORNERS_KEY]: slice } };
};
const pick = () => ({ type: 'submit', playerId: 'ann', id: 'm1', key: CORNERS_KEY, action: { type: 'pick', corner: 'b' }, at: 5000 }) as never;
const size = (r: RoomState) => JSON.stringify((r.shared as Record<string, unknown>)[CORNERS_KEY]).length;

describe('corners at the room size limit', () => {
  it('lets a player pick when departed players fill the room', () => {
    const r = roomWith(600);
    expect(size(r)).toBeGreaterThan(MAX_SHARED_SIZE - 4);
    expect(size(r)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, pick(), 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, pick(), 'ann', settings);
    expect(readCorners(after)?.picks).toEqual({ ann: 'b' });
  });

  it('keeps every pick when the room has space', () => {
    const after = applyRoomEvent(roomWith(10, false), pick(), 'ann', settings);
    expect(Object.keys((after.shared as Record<string, { picks: object }>)[CORNERS_KEY]!.picks)).toHaveLength(11);
  });

  it('keeps every pick when the result lands exactly on the limit', () => {
    const r = roomWith(10, false);
    const slice = (r.shared as Record<string, { picks: Record<string, string> }>)[CORNERS_KEY]!;
    // ann's pick adds `,"ann":"b"` (10 characters); one padded key brings the result to exactly the limit.
    let room = MAX_SHARED_SIZE - 10 - JSON.stringify(slice).length;
    // Ids are read back only up to 64 characters, so the padding is several keys, the last one making up the rest.
    for (let i = 0; room > 0; i++) {
      const len = room - 7 > 64 + 7 ? 60 : room - 7;
      slice.picks[`${i}`.padEnd(len, 'p')] = 'a';
      room -= len + 7;
    }
    expect(size(r)).toBe(MAX_SHARED_SIZE - 10);
    const before = Object.keys(slice.picks).length;
    const after = applyRoomEvent(r, pick(), 'ann', settings);
    expect(size(after)).toBe(MAX_SHARED_SIZE);
    expect(Object.keys((after.shared as Record<string, { picks: object }>)[CORNERS_KEY]!.picks)).toHaveLength(before + 1);
  });
});
