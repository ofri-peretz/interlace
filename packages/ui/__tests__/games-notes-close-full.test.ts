/**
 * Closing the note board writes `"open":false`, one character longer than `"open":true`, and the room refuses a
 * slice over `MAX_SHARED_SIZE`. A board the room had filled to the limit with notes of players who left (a phone
 * that rejoins gets a new id) left the host unable to close it: every `open` was refused as full. A close lets
 * those notes go, as `add` and `move` do, and only when it would not fit.
 */
import { describe, expect, it } from 'vitest';

import { NOTES_KEY, notesActivity } from '../src/games/live-text-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [NOTES_KEY]: notesActivity() } };
const columns = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
];
const note = (id: string, by: string, text: string) => ({ id, column: 'a', text, by, at: 1000 });
const close = { type: 'submit', playerId: 'host', id: 'c1', key: NOTES_KEY, action: { type: 'open', on: false }, at: 5000 } as never;

/** A room whose notes slice is, once the host closes it, exactly `target` long (departed players hold the rest). */
function roomWithCloseLanding(target: number): RoomState {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  const build = (pad: number, open: boolean) => ({
    columns,
    notes: [note('n1', 'ann', 'mine'), note('n2', 'gone-1', 'x'.repeat(pad)), note('n3', 'gone-2', 'y')],
    moves: [] as { id: string; column: string; at: number }[],
    open,
    n: 3,
  });
  const pad = target - JSON.stringify(build(0, false)).length;
  expect(JSON.stringify(build(pad, false)).length).toBe(target);
  return { ...r, shared: { [NOTES_KEY]: build(pad, true) } };
}
const slice = (r: RoomState) => (r.shared as Record<string, { notes: { id: string }[]; open: boolean }>)[NOTES_KEY]!;

describe('closing a note board at the room size limit', () => {
  it('lets the host close it when departed players fill the room', () => {
    const r = roomWithCloseLanding(MAX_SHARED_SIZE + 1);
    expect(rejectRoomEvent(r, close, 'host', settings)).toBeNull();
    const after = applyRoomEvent(r, close, 'host', settings);
    expect(slice(after).open).toBe(false);
    expect(slice(after).notes.map((n) => n.id)).toEqual(['n1']);
    expect(JSON.stringify(slice(after)).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
  });

  it('keeps every note when the close lands exactly on the limit', () => {
    const r = roomWithCloseLanding(MAX_SHARED_SIZE);
    const after = applyRoomEvent(r, close, 'host', settings);
    expect(slice(after).open).toBe(false);
    expect(slice(after).notes.map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
    expect(JSON.stringify(slice(after)).length).toBe(MAX_SHARED_SIZE);
  });

  it('drops the moves of the notes it lets go and keeps the others', () => {
    const r = roomWithCloseLanding(MAX_SHARED_SIZE + 1);
    const raw = slice(r) as unknown as { moves: { id: string; column: string; at: number }[] };
    raw.moves = [
      { id: 'n1', column: 'b', at: 1 },
      { id: 'n2', column: 'b', at: 2 },
    ];
    const after = applyRoomEvent(r, close, 'host', settings);
    expect((slice(after) as unknown as { moves: { id: string }[] }).moves.map((m) => m.id)).toEqual(['n1']);
  });
});
