/**
 * Raised hands keep a hand for everyone who raised one, including players who have left and never come
 * back (a phone that rejoins gets a new id). Over a long session those hands reach the room's size limit,
 * after which the room refuses every `raise` as full and nobody still in the room can join the line.
 * The hands of players no longer in the room are shown nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { HANDS_KEY, handsActivity, readHands } from '../src/games/live-activities-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [HANDS_KEY]: handsActivity } };
const gone = (i: number) => `${String(i).padStart(4, '0')}-${'g'.repeat(59)}`;

const roomWith = (departed: number, fill = true, speaking: { by: string; name: string; at: number } | null = null): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  r = applyRoomEvent(r, { type: 'join', playerId: 'bob', name: 'Bob' }, 'bob', settings);
  const hands = Array.from({ length: departed }, (_, i) => ({ by: gone(i), name: 'Gone', at: 1 }));
  const slice = { hands, speaking };
  // Short-id hands top it up to the limit, so ann's own hand is what tips it over.
  for (let i = 0; fill && JSON.stringify(slice).length < MAX_SHARED_SIZE - 36; i++) hands.push({ by: `s${i}`, name: 'G', at: 1 });
  return { ...r, shared: { [HANDS_KEY]: slice } };
};
const raise = { type: 'submit', playerId: 'ann', id: 'm1', key: HANDS_KEY, action: { type: 'raise' }, at: 5000 } as never;
const size = (r: RoomState) => JSON.stringify((r.shared as Record<string, unknown>)[HANDS_KEY]).length;

describe('raised hands at the room size limit', () => {
  it('lets a player raise a hand when departed players fill the room', () => {
    const r = roomWith(300);
    expect(size(r)).toBeGreaterThan(MAX_SHARED_SIZE - 37);
    expect(size(r)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, raise, 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, raise, 'ann', settings);
    expect(readHands(after)?.hands.map((h) => h.by)).toEqual(['ann']);
    expect(size(after)).toBeLessThan(200);
  });

  it('keeps every hand when the room has space', () => {
    const after = applyRoomEvent(roomWith(10, false), raise, 'ann', settings);
    expect((after.shared as Record<string, { hands: unknown[] }>)[HANDS_KEY]!.hands).toHaveLength(11);
  });

  it('keeps the speaker who is still in the room and drops one who left', () => {
    const here = applyRoomEvent(roomWith(300, true, { by: 'bob', name: 'Bob', at: 2 }), raise, 'ann', settings);
    expect(readHands(here)?.speaking?.by).toBe('bob');
    const left = applyRoomEvent(roomWith(300, true, { by: gone(999), name: 'Gone', at: 2 }), raise, 'ann', settings);
    expect((left.shared as Record<string, { speaking: unknown }>)[HANDS_KEY]!.speaking).toBeNull();
  });

  it('drops nothing when the raise lands exactly on the limit', () => {
    const r = roomWith(10, false);
    const slice = (r.shared as Record<string, { hands: { name: string }[] }>)[HANDS_KEY]!;
    // `ann`'s hand adds 36 characters; pad one departed hand's name until the result is exactly the limit.
    slice.hands[0]!.name += 'x'.repeat(MAX_SHARED_SIZE - 36 - size(r));
    const after = applyRoomEvent(r, raise, 'ann', settings);
    expect(size(after)).toBe(MAX_SHARED_SIZE);
    expect(slice.hands).toHaveLength(10);
    expect((after.shared as Record<string, { hands: unknown[] }>)[HANDS_KEY]!.hands).toHaveLength(11);
  });
});
