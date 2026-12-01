/**
 * A spectrum keeps a dot for everyone who ever placed one, including players who have left and never
 * come back (a phone that rejoins gets a new id). Over a long session those dots reach the room's size
 * limit, after which the room refuses every `place` as full and nobody still in the room can move theirs.
 * The dots of players no longer in the room are shown nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { SPECTRUM_KEY, readSpectrum, spectrumActivity } from '../src/games/live-activities-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [SPECTRUM_KEY]: spectrumActivity() } };
const gone = (i: number) => `${String(i).padStart(4, '0')}-${'g'.repeat(59)}`;

const roomWith = (departed: number, fill = true): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  const placed = Object.fromEntries(Array.from({ length: departed }, (_, i) => [gone(i), 50]));
  // Short-id dots top it up to the limit, so ann's own dot is what tips it over.
  const slice = { placed, open: true };
  for (let i = 0; fill && JSON.stringify(slice).length < MAX_SHARED_SIZE - 3; i++) placed[`s${i}`] = 5;
  return { ...r, shared: { [SPECTRUM_KEY]: slice } };
};
const place = (value: number) => ({ type: 'submit', playerId: 'ann', id: 'm1', key: SPECTRUM_KEY, action: { type: 'place', value }, at: 5000 }) as never;
const size = (r: RoomState) => JSON.stringify((r.shared as Record<string, unknown>)[SPECTRUM_KEY]).length;

describe('a spectrum at the room size limit', () => {
  it('lets a player place when departed players fill the room', () => {
    const r = roomWith(856);
    expect(size(r)).toBeGreaterThan(MAX_SHARED_SIZE - 4);
    expect(size(r)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, place(70), 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, place(70), 'ann', settings);
    expect(readSpectrum(after)?.values).toEqual([70]);
    expect(size(after)).toBeLessThan(200);
  });

  it('keeps every dot when the room has space', () => {
    const r = roomWith(10, false);
    const after = applyRoomEvent(r, place(70), 'ann', settings);
    expect(Object.keys((after.shared as Record<string, { placed: object }>)[SPECTRUM_KEY]!.placed)).toHaveLength(11);
  });
});
