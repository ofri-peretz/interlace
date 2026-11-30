/**
 * An exit ticket keeps each player's answers for as long as the room does, including players who have left
 * and never come back (a phone that rejoins gets a new id). Over a long session those answers reach the room's
 * size limit, after which the room refused every `send` and the host's close as full. Answers of players no
 * longer in the room are shown nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { EXIT_TICKET_KEY, exitTicketActivity, readExitTicket } from '../src/games/exit-ticket-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [EXIT_TICKET_KEY]: exitTicketActivity } };
const gone = (i: number) => `${String(i).padStart(4, '0')}-${'g'.repeat(59)}`;
const questions = [{ id: 'q', kind: 'scale', prompt: 'How clear?', min: 1, max: 5 }];
const answer = { q: 3 };

/** A room whose ticket holds `departed` answers and whose JSON length is exactly `target`. */
const roomAt = (departed: number, target: number | null, open = true): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  const responses: Record<string, unknown> = Object.fromEntries(Array.from({ length: departed }, (_, i) => [gone(i), answer]));
  const slice = { questions, responses, open };
  if (target !== null) {
    // An id of L characters adds L + 4 + the answer's length: quotes, colon, comma.
    const ov = JSON.stringify(answer).length + 4;
    for (let n = 0; JSON.stringify(slice).length !== target; n++) {
      const rem = target - JSON.stringify(slice).length;
      if (n > 1000 || rem < ov + 1) throw new Error(`cannot land on ${target}: ${rem} left`);
      let len = Math.min(64, rem - ov);
      if (rem - len - ov > 0 && rem - len - ov <= ov) len = rem - 2 * ov - 1;
      responses[`${n}`.padStart(len, 'x').slice(-len)] = answer;
    }
  }
  return { ...r, shared: { [EXIT_TICKET_KEY]: slice } };
};
const send = { type: 'submit', playerId: 'ann', id: 'm1', key: EXIT_TICKET_KEY, action: { type: 'send', answers: { q: 4 } }, at: 5000 } as never;
const host = (action: object) => ({ type: 'submit', playerId: 'host', id: 'h1', key: EXIT_TICKET_KEY, action, at: 6000 }) as never;
const slice = (r: RoomState) => (r.shared as Record<string, { responses: Record<string, unknown>; open: boolean }>)[EXIT_TICKET_KEY]!;
const size = (r: RoomState) => JSON.stringify(slice(r)).length;

describe('an exit ticket at the room size limit', () => {
  it('lets a player send when departed players fill the room', () => {
    const r = roomAt(600, MAX_SHARED_SIZE);
    expect(size(r)).toBe(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, send, 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, send, 'ann', settings);
    expect(readExitTicket(after)?.responses).toEqual({ ann: { q: 4 } });
    expect(Object.keys(slice(after).responses)).toEqual(['ann']);
  });

  it('lets the host close a full room, letting go of departed answers', () => {
    const r = roomAt(600, MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, host({ type: 'close', on: true }), 'host', settings)).toBeNull();
    const after = applyRoomEvent(r, host({ type: 'close', on: true }), 'host', settings);
    expect(slice(after).open).toBe(false);
    expect(size(after)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(Object.keys(slice(after).responses)).toEqual([]);
  });

  it('keeps present players\' answers when the host closes a full room', () => {
    const r = roomAt(600, MAX_SHARED_SIZE);
    const withAnn = { ...r, shared: { [EXIT_TICKET_KEY]: { ...slice(r), responses: { ...slice(r).responses, ann: { q: 2 } } } } } as RoomState;
    const after = applyRoomEvent(withAnn, host({ type: 'close', on: true }), 'host', settings);
    expect(Object.keys(slice(after).responses)).toEqual(['ann']);
  });

  it('keeps every answer when the result lands exactly on the limit', () => {
    // 'ann' adds `,"ann":{"q":4}` (14 characters).
    const base = roomAt(600, MAX_SHARED_SIZE - 14);
    const after = applyRoomEvent(base, send, 'ann', settings);
    expect(size(after)).toBe(MAX_SHARED_SIZE);
    expect(Object.keys(slice(after).responses)).toHaveLength(Object.keys(slice(base).responses).length + 1);
  });

  it('keeps every answer when the room has space', () => {
    const after = applyRoomEvent(roomAt(10, null), send, 'ann', settings);
    expect(Object.keys(slice(after).responses)).toHaveLength(11);
    const closed = applyRoomEvent(roomAt(10, null), host({ type: 'close', on: true }), 'host', settings);
    expect(Object.keys(slice(closed).responses)).toHaveLength(10);
  });
});
