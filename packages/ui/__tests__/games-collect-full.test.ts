/**
 * Rating, quadrant, pin, ranking, points, dots, prediction and typed answer keep an answer for everyone who
 * ever answered, including players who have left and never come back (a phone that rejoins gets a new id).
 * Over a long session those answers reach the room's size limit, after which the room refuses every `send`
 * as full. The answers of players no longer in the room are shown nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { PREDICTION_KEY, RATING_KEY, predictionActivity, ratingActivity, readPrediction, readRating } from '../src/games/live-collect-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [RATING_KEY]: ratingActivity, [PREDICTION_KEY]: predictionActivity } };
const gone = (i: number) => `${String(i).padStart(4, '0')}-${'g'.repeat(59)}`;

/** Adds players' entries (ids the room reads back, at most 64 chars) until the slice is exactly `target` long. */
const fillTo = (slice: { entries: Record<string, unknown> }, value: unknown, target: number) => {
  for (let n = 0; n < 1000; n++) {
    const rem = target - JSON.stringify(slice).length;
    if (rem === 0) return;
    // An entry whose id is L characters long adds L + ov characters: the quotes, colon, comma and the value.
    const ov = JSON.stringify(value).length + 4;
    if (rem < ov + 1) throw new Error(`cannot land on ${target}: ${rem} left`);
    let len = Math.min(64, rem - ov);
    if (rem - len - ov > 0 && rem - len - ov <= ov) len = rem - 2 * ov - 1;
    if (len < 1) throw new Error(`cannot land on ${target}: ${rem} left`);
    slice.entries[`${n}`.padStart(len, 'x').slice(-len)] = value;
  }
  throw new Error('fill did not converge');
};

const roomWith = (key: string, meta: object, value: unknown, departed: number, target: number | null = MAX_SHARED_SIZE): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  const entries: Record<string, unknown> = Object.fromEntries(Array.from({ length: departed }, (_, i) => [gone(i), value]));
  const slice = { meta, entries, open: true, revealed: null };
  if (target !== null) fillTo(slice, value, target);
  return { ...r, shared: { [key]: slice } };
};
const send = (key: string, value: unknown) => ({ type: 'submit', playerId: 'ann', id: 'm1', key, action: { type: 'send', value }, at: 5000 }) as never;
const size = (r: RoomState, key: string) => JSON.stringify((r.shared as Record<string, unknown>)[key]).length;
const ids = (r: RoomState, key: string) => Object.keys((r.shared as Record<string, { entries: object }>)[key]!.entries);

describe('collected answers at the room size limit', () => {
  it('lets a player answer when departed players fill the room', () => {
    const r = roomWith(RATING_KEY, { min: 1, max: 5 }, 3, 600);
    expect(size(r, RATING_KEY)).toBeGreaterThan(MAX_SHARED_SIZE - 20);
    expect(size(r, RATING_KEY)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, send(RATING_KEY, 4), 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, send(RATING_KEY, 4), 'ann', settings);
    expect(readRating(after)?.entries).toEqual({ ann: 4 });
    expect(ids(after, RATING_KEY)).toEqual(['ann']);
  });

  it('lets a player lock a prediction when departed players fill the room', () => {
    const r = roomWith(PREDICTION_KEY, { options: ['a', 'b'] }, 'a', 600);
    expect(rejectRoomEvent(r, send(PREDICTION_KEY, 'b'), 'ann', settings)).toBeNull();
    expect(readPrediction(applyRoomEvent(r, send(PREDICTION_KEY, 'b'), 'ann', settings))?.entries).toEqual({ ann: 'b' });
  });

  it('keeps every answer when the result lands exactly on the limit', () => {
    // 'ann' adds `,"ann":4` (8 characters), which lands the slice on the limit; the limit itself is allowed.
    const base = roomWith(RATING_KEY, { min: 1, max: 5 }, 3, 600, MAX_SHARED_SIZE - 8);
    expect(size(base, RATING_KEY)).toBe(MAX_SHARED_SIZE - 8);
    const after = applyRoomEvent(base, send(RATING_KEY, 4), 'ann', settings);
    expect(size(after, RATING_KEY)).toBe(MAX_SHARED_SIZE);
    expect(ids(after, RATING_KEY)).toHaveLength(ids(base, RATING_KEY).length + 1);
    expect(ids(after, RATING_KEY)).toContain('ann');
  });

  it('keeps every answer when the room has space', () => {
    const after = applyRoomEvent(roomWith(RATING_KEY, { min: 1, max: 5 }, 3, 10, null), send(RATING_KEY, 4), 'ann', settings);
    expect(ids(after, RATING_KEY)).toHaveLength(11);
  });
  describe('the host\'s own moves', () => {
    const host = (key: string, action: object) => ({ type: 'submit', playerId: 'host', id: 'h1', key, action, at: 6000 }) as never;

    it('closes a room that sits exactly at the limit, letting go of departed answers', () => {
      const r = roomWith(RATING_KEY, { min: 1, max: 5 }, 3, 600);
      expect(size(r, RATING_KEY)).toBe(MAX_SHARED_SIZE);
      const action = host(RATING_KEY, { type: 'open', on: false });
      expect(rejectRoomEvent(r, action, 'host', settings)).toBeNull();
      const after = applyRoomEvent(r, action, 'host', settings);
      expect(readRating(after)?.open).toBe(false);
      expect(size(after, RATING_KEY)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    });

    it('keeps the answer of a player still in the room and lets go of those who left', () => {
      const r = roomWith(RATING_KEY, { min: 1, max: 5 }, 3, 600, null);
      const slice = (r.shared as Record<string, { entries: Record<string, unknown> }>)[RATING_KEY]!;
      slice.entries.ann = 3;
      fillTo(slice, 3, MAX_SHARED_SIZE);
      const action = host(RATING_KEY, { type: 'open', on: false });
      const after = applyRoomEvent(r, action, 'host', settings);
      expect(ids(after, RATING_KEY)).toEqual(['ann']);
      expect(readRating(after)?.open).toBe(false);
    });

    it('reveals the outcome of a full prediction', () => {
      const r = roomWith(PREDICTION_KEY, { options: ['a', 'bbbbbbbb'] }, 'a', 600);
      const action = host(PREDICTION_KEY, { type: 'reveal', value: 'bbbbbbbb' });
      expect(rejectRoomEvent(r, action, 'host', settings)).toBeNull();
      const after = applyRoomEvent(r, action, 'host', settings);
      expect(readPrediction(after)?.revealed).toBe('bbbbbbbb');
    });

    it('keeps every answer when the host\'s move still fits', () => {
      const r = roomWith(RATING_KEY, { min: 1, max: 5 }, 3, 10, MAX_SHARED_SIZE - 1);
      const after = applyRoomEvent(r, host(RATING_KEY, { type: 'open', on: false }), 'host', settings);
      expect(size(after, RATING_KEY)).toBe(MAX_SHARED_SIZE);
      expect(ids(after, RATING_KEY)).toEqual(ids(r, RATING_KEY));
    });
  });
});
