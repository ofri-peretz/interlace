/**
 * A rejoining phone gets a new player id, so the votes of ids that have left pile up on questions that stay.
 * `readBoard` hides them, yet a popular question's vote list filled `MAX_SHARED_SIZE` and every ask, vote and
 * host move was refused as `full`: dropping questions cannot help when the votes sit on a question still shown.
 */
import { describe, expect, it } from 'vitest';

import { BOARD_KEY, boardActivity, readBoard } from '../src/games/live-activities-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [BOARD_KEY]: boardActivity() } };
const gone = (n: number) => Array.from({ length: n }, (_, i) => `g${String(i).padStart(4, '0')}`); // 8 chars each in JSON: "g0000",
const q = (id: string, by: string, votes: string[], text = 'Why?') => ({ id, text, by, at: 1, status: 'live', votes });
const board = (questions: unknown[], seq: number) => ({ questions, moderated: false, open: true, pinned: null, seq });

function roomWith(s: unknown): RoomState {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  for (const [id, name] of [['ann', 'Ann'], ['bob', 'Bob']] as const) r = applyRoomEvent(r, { type: 'join', playerId: id, name }, id, settings);
  return { ...r, shared: { [BOARD_KEY]: s } };
}
const ask = { type: 'submit', playerId: 'ann', id: 'm1', key: BOARD_KEY, action: { type: 'ask', text: 'What now?' }, at: 5000 } as never;
const held = (r: RoomState) => (r.shared as Record<string, { questions: { id: string; votes: string[] }[] }>)[BOARD_KEY]!.questions;
const size = (s: unknown) => JSON.stringify(s).length;

describe('a Q&A board whose votes come from players who have left', () => {
  it('lets a live player ask once departed voters fill the room limit', () => {
    const r = roomWith(board([q('q1', 'bob', [...gone(7600), 'ann'])], 1));
    expect(size((r.shared as Record<string, unknown>)[BOARD_KEY])).toBeGreaterThan(MAX_SHARED_SIZE - 300);
    expect(rejectRoomEvent(r, ask, 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, ask, 'ann', settings);
    expect(held(after).map((x) => x.id)).toEqual(['q1', 'q2']);
    expect(held(after)[0]!.votes).toEqual(['ann']);
    expect(readBoard(after)?.questions[0]!.votes).toEqual(['ann']);
  });

  it('keeps the votes of players who left while the board fits', () => {
    const r = roomWith(board([q('q1', 'bob', [...gone(20), 'ann'])], 1));
    expect(held(applyRoomEvent(r, ask, 'ann', settings))[0]!.votes).toHaveLength(21);
  });

  // The state after ann's ask has the departed question q2..q21 dropped, and q1's votes kept or not by size.
  const after = (pad: number, n: number) =>
    board([q('q1', 'bob', gone(n), 'a'.repeat(1 + pad)), { id: 'q22', text: 'What now?', by: 'ann', at: 5000, status: 'live', votes: [] }], 22);
  const departedQs = Array.from({ length: 20 }, (_, i) => q(`q${i + 2}`, `lost${i}`, [], 'x'.repeat(200)));
  const start = (pad: number, n: number) => board([q('q1', 'bob', gone(n), 'a'.repeat(1 + pad)), ...departedQs], 21);

  it('keeps departed votes when dropping departed questions lands exactly on the limit', () => {
    const n = 7000;
    const pad = MAX_SHARED_SIZE - size(after(0, n));
    expect(pad).toBeGreaterThanOrEqual(0);
    expect(size(after(pad, n))).toBe(MAX_SHARED_SIZE);
    const r = applyRoomEvent(roomWith(start(pad, n)), ask, 'ann', settings);
    expect(held(r).map((x) => x.id)).toEqual(['q1', 'q22']);
    expect(held(r)[0]!.votes).toHaveLength(n);
  });

  it('drops departed votes one character over the limit', () => {
    const n = 7000;
    const pad = MAX_SHARED_SIZE - size(after(0, n)) + 1;
    expect(size(after(pad, n))).toBe(MAX_SHARED_SIZE + 1);
    const r = applyRoomEvent(roomWith(start(pad, n)), ask, 'ann', settings);
    expect(held(r).map((x) => x.id)).toEqual(['q1', 'q22']);
    expect(held(r)[0]!.votes).toEqual([]);
  });
});
