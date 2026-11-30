/**
 * A rejoining phone gets a new player id, so questions asked by ids that have left pile up in the board's
 * slice. They are shown nowhere (`readBoard` hides them), yet they filled `MAX_SHARED_SIZE` and every live
 * player's `ask` was refused as `full`. Only when the slice is over the limit do they make room.
 */
import { describe, expect, it } from 'vitest';

import { BOARD_KEY, boardActivity, readBoard } from '../src/games/live-activities-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [BOARD_KEY]: boardActivity() } };
const question = (i: number, by: string) => ({ id: `q${i + 1}`, text: 'x'.repeat(200), by, at: i, status: 'live', votes: [] as string[] });

function slice(count: number, by: (i: number) => string) {
  return { questions: Array.from({ length: count }, (_, i) => question(i, by(i))), moderated: false, open: true, pinned: null, seq: count };
}
const roomWith = (s: unknown): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  return { ...r, shared: { [BOARD_KEY]: s } };
};
const ask = (id: string, text: string) => ({ type: 'submit', playerId: 'ann', id, key: BOARD_KEY, action: { type: 'ask', text }, at: 5000 }) as never;
const held = (r: RoomState) => (r.shared as Record<string, { questions: { id: string; by: string }[] }>)[BOARD_KEY]!.questions;

describe('a Q&A board filled by players who have left', () => {
  it('lets a live player ask once the board is over the size limit', () => {
    const full = slice(250, (i) => `gone${i}`);
    expect(JSON.stringify(full).length).toBeGreaterThan(MAX_SHARED_SIZE - 300);
    const r = roomWith(full);
    expect(rejectRoomEvent(r, ask('m1', 'What now?'), 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, ask('m1', 'What now?'), 'ann', settings);
    expect(held(after).map((q) => q.by)).toEqual(['ann']);
    expect(held(after)[0]!.id).toBe('q251');
    expect(readBoard(after)?.questions.map((q) => q.text)).toEqual(['What now?']);
  });

  it('keeps the questions of players who left while the board fits', () => {
    const r = roomWith(slice(10, (i) => `gone${i}`));
    const after = applyRoomEvent(r, ask('m1', 'What now?'), 'ann', settings);
    expect(held(after)).toHaveLength(11);
  });

  it('keeps a present player question when it makes room', () => {
    const s = slice(250, (i) => (i === 0 ? 'ann' : `gone${i}`));
    const after = applyRoomEvent(roomWith(s), ask('m1', 'What now?'), 'ann', settings);
    expect(held(after).map((q) => q.id)).toEqual(['q1', 'q251']);
  });

  it('keeps the newest id when a departed player holds it, so the next ask never reuses it', () => {
    // bob (still here) asked q1, q250 belongs to a player who left; ann's vote on q1 pushes the slice over the limit.
    const s = slice(250, (i) => (i === 0 ? 'bob' : `gone${i}`));
    const r = { ...applyRoomEvent(roomWith(s), { type: 'join', playerId: 'bob', name: 'Bob' }, 'bob', settings), shared: { [BOARD_KEY]: s } };
    const vote = { type: 'submit', playerId: 'ann', id: 'v1', key: BOARD_KEY, action: { type: 'vote', id: 'q1' }, at: 5000 } as never;
    const after = applyRoomEvent(r, vote, 'ann', settings);
    expect(held(after).map((q) => q.id)).toEqual(['q1', 'q250']);
  });

  it('keeps departed players\' questions when dropping the dismissed lands exactly on the limit', () => {
    // q1..q50 dismissed, q51..q70 asked by players who left; ann's ask becomes q71 either way.
    const board = (pad: number, dismissed: boolean) => {
      const live = Array.from({ length: 20 }, (_, i) => question(50 + i, `gone${i}`));
      live[0] = { ...live[0]!, text: live[0]!.text + 'x'.repeat(pad) };
      const gone = Array.from({ length: 50 }, (_, i) => ({ ...question(i, `gone${i}`), status: 'dismissed' }));
      return { questions: dismissed ? [...gone, ...live] : live, moderated: false, open: true, pinned: null, seq: 70 };
    };
    const slot = (r: RoomState) => JSON.stringify((r.shared as Record<string, unknown>)[BOARD_KEY]).length;
    const pad = MAX_SHARED_SIZE - slot(applyRoomEvent(roomWith(board(0, false)), ask('m1', 'What now?'), 'ann', settings));
    const after = applyRoomEvent(roomWith(board(pad, true)), ask('m1', 'What now?'), 'ann', settings);
    expect(slot(after)).toBe(MAX_SHARED_SIZE);
    expect(held(after)).toHaveLength(21);
  });
});
