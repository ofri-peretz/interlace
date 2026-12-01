/**
 * A Q&A board that has grown to the room's size limit must not lock the host out of cleaning it up: the
 * room refuses any move whose slice is over `MAX_SHARED_SIZE`, so a flood of long questions used to leave
 * even `dismiss` refused as `full`. Dismissed questions are shown nowhere, so they make room.
 */
import { describe, expect, it } from 'vitest';

import { BOARD_KEY, boardActivity, readBoard } from '../src/games/live-activities-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [BOARD_KEY]: boardActivity() } };
const status = (i: number, s: string) => ({ id: `q${i + 1}`, text: 'x'.repeat(200), by: `p${i % 40}`, at: i, status: s, votes: [] as string[] });

/** A board slice whose JSON is exactly `MAX_SHARED_SIZE` characters, every question in `state`. */
function fullSlice(state: string, pinned: string | null = null) {
  const questions = Array.from({ length: 150 }, (_, i) => status(i, state));
  const slice = { questions, moderated: false, open: true, pinned, seq: 150 };
  const pad = MAX_SHARED_SIZE - JSON.stringify(slice).length;
  questions[149]!.text = 'x'.repeat(200 + pad);
  expect(JSON.stringify(slice)).toHaveLength(MAX_SHARED_SIZE);
  return slice;
}

const roomWith = (slice: unknown): RoomState => {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  return { ...r, shared: { [BOARD_KEY]: slice } };
};
const move = (playerId: string, id: string, action: unknown) => ({ type: 'submit', playerId, id, key: BOARD_KEY, action, at: 5000 }) as never;

describe('a Q&A board at the room size limit', () => {
  it('lets the host dismiss a question, which frees its room', () => {
    const r = roomWith(fullSlice('live'));
    expect(rejectRoomEvent(r, move('host', 'm1', { type: 'dismiss', id: 'q1' }), 'host', settings)).toBeNull();
    const after = applyRoomEvent(r, move('host', 'm1', { type: 'dismiss', id: 'q1' }), 'host', settings);
    expect(readBoard({ shared: after.shared, players: [...after.players, ...Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, name: 'p', connected: true }))] })?.questions).toHaveLength(149);
  });

  it('lets a player ask when the board is full of dismissed questions', () => {
    const r = roomWith(fullSlice('dismissed'));
    expect(rejectRoomEvent(r, move('ann', 'm1', { type: 'ask', text: 'What now?' }), 'ann', settings)).toBeNull();
  });

  it('keeps a live question and its pin when it makes room', () => {
    const slice = fullSlice('dismissed');
    slice.questions[0]!.status = 'live';
    slice.pinned = 'q1';
    const after = applyRoomEvent(roomWith(slice), move('ann', 'm1', { type: 'ask', text: 'What now?' }), 'ann', settings);
    const kept = (after.shared as Record<string, { questions: { id: string }[]; pinned: string | null }>)[BOARD_KEY]!;
    expect(kept.questions.map((q) => q.id)).toEqual(['q1', 'q151']);
    expect(kept.pinned).toBe('q1');
  });

  it('numbers a new question above every id a stored board already holds, even when its seq is behind', () => {
    const old = { questions: [{ ...status(0, 'live'), id: 'q500' }, { ...status(1, 'live'), id: 'q7' }], moderated: false, open: true, pinned: null, seq: 3 };
    const after = applyRoomEvent(roomWith(old), move('ann', 'm1', { type: 'ask', text: 'What now?' }), 'ann', settings);
    const ids = (after.shared as Record<string, { questions: { id: string }[] }>)[BOARD_KEY]!.questions.map((q) => q.id);
    expect(ids).toEqual(['q500', 'q7', 'q501']);
  });

  it('ignores an id that is not q and a number when numbering', () => {
    const odd = { questions: [{ ...status(0, 'live'), id: 'custom' }, { ...status(1, 'live'), id: 'q2x' }], moderated: false, open: true, pinned: null, seq: 2 };
    const after = applyRoomEvent(roomWith(odd), move('ann', 'm1', { type: 'ask', text: 'What now?' }), 'ann', settings);
    expect((after.shared as Record<string, { questions: { id: string }[] }>)[BOARD_KEY]!.questions.map((q) => q.id)).toEqual(['custom', 'q2x', 'q3']);
  });
});

describe('ids when a full board makes room', () => {
  it('does not give a new question the id of the newest question the host dismissed', () => {
    const ids = (r: RoomState) => (r.shared as Record<string, { questions: { id: string; status: string }[] }>)[BOARD_KEY]!.questions;
    const slice = fullSlice('live');
    slice.questions[0]!.status = 'dismissed';
    const dismissed = applyRoomEvent(roomWith(slice), move('host', 'm1', { type: 'dismiss', id: 'q150' }), 'host', settings);
    expect(ids(dismissed).filter((q) => q.status === 'dismissed').map((q) => q.id)).toEqual(['q150']);
    const asked = applyRoomEvent(dismissed, move('ann', 'm2', { type: 'ask', text: 'What now?' }), 'ann', settings);
    expect(ids(asked).filter((q) => q.id === 'q150')).toHaveLength(1);
    expect(ids(asked).at(-1)!.id).toBe('q151');
  });
});
