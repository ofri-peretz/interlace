/**
 * A move on the note board adds a record to the slice, and the room refuses a slice over `MAX_SHARED_SIZE`.
 * Notes of players who left (a phone that rejoins gets a new id) are shown nowhere, yet they filled the room:
 * `add` lets them go before it refuses, but `move` did not, so every move was refused as full until someone
 * added a note. A move lets them go the same way, and only when the move would not fit.
 */
import { describe, expect, it } from 'vitest';

import { NOTES_KEY, notesActivity, readNotes } from '../src/games/live-text-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

const settings = { activities: { [NOTES_KEY]: notesActivity() } };
const columns = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
];
const note = (id: string, by: string, text: string) => ({ id, column: 'a', text, by, at: 1000 });
const move = (id = 'n1') => ({ type: 'submit', playerId: 'ann', id: 'm1', key: NOTES_KEY, action: { type: 'move', id, column: 'b' }, at: 5000 }) as never;

/** A room whose notes slice is, once ann's move of `n1` is applied, exactly `target` long (departed players hold the rest). */
function roomWithMoveLanding(target: number): RoomState {
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  r = applyRoomEvent(r, { type: 'join', playerId: 'bob', name: 'Bob' }, 'bob', settings);
  const build = (pad: number) => ({
    columns,
    notes: [note('n1', 'ann', 'mine'), note('n2', 'bob', 'his'), note('n3', 'gone-1', 'x'.repeat(pad)), note('n4', 'gone-2', 'y')],
    moves: [] as { id: string; column: string; at: number }[],
    open: true,
    n: 4,
  });
  const moved = (pad: number) => ({ ...build(pad), moves: [{ id: 'n1', column: 'b', at: 5000 }] });
  const pad = target - JSON.stringify(moved(0)).length;
  expect(JSON.stringify(moved(pad)).length).toBe(target);
  return { ...r, shared: { [NOTES_KEY]: build(pad) } };
}
const ids = (r: RoomState) => (r.shared as Record<string, { notes: { id: string }[] }>)[NOTES_KEY]!.notes.map((n) => n.id);

describe('moving a note at the room size limit', () => {
  it('lets a move through when departed players fill the room', () => {
    const r = roomWithMoveLanding(MAX_SHARED_SIZE + 1);
    expect(rejectRoomEvent(r, move(), 'ann', settings)).toBeNull();
    const after = applyRoomEvent(r, move(), 'ann', settings);
    expect(ids(after)).toEqual(['n1', 'n2']);
    expect(readNotes(after)?.moves).toEqual([{ id: 'n1', column: 'b', at: 5000 }]);
    expect(JSON.stringify((after.shared as Record<string, unknown>)[NOTES_KEY]).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
  });

  it('keeps every note when the move lands exactly on the limit', () => {
    const r = roomWithMoveLanding(MAX_SHARED_SIZE);
    const after = applyRoomEvent(r, move(), 'ann', settings);
    expect(ids(after)).toEqual(['n1', 'n2', 'n3', 'n4']);
    expect(JSON.stringify((after.shared as Record<string, unknown>)[NOTES_KEY]).length).toBe(MAX_SHARED_SIZE);
  });

  it('drops the moves of the notes it lets go', () => {
    const r = roomWithMoveLanding(MAX_SHARED_SIZE + 1);
    const slice = (r.shared as Record<string, { moves: unknown[] }>)[NOTES_KEY]!;
    slice.moves = [{ id: 'n3', column: 'b', at: 2000 }];
    const after = applyRoomEvent(r, move(), 'ann', settings);
    expect((after.shared as Record<string, { moves: { id: string }[] }>)[NOTES_KEY]!.moves.map((m) => m.id)).toEqual(['n1']);
  });
});
