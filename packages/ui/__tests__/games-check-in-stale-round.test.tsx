import { describe, expect, it } from 'vitest';

import { checkInActivity, currentRound, readCheckIn, CHECK_IN_KEY } from '../src/games/check-in-model.js';
import type { ActivityContext } from '../src/games/room-model.js';

const host = { host: true, playerId: 'h', at: 1, players: [] } as unknown as ActivityContext;
const phone = { host: false, playerId: 'p1', at: 2, players: [{ id: 'p1', name: 'A', connected: true }] } as unknown as ActivityContext;

function slice(r: ReturnType<typeof checkInActivity>) {
  if (!('slice' in r)) throw new Error('refused ' + JSON.stringify(r));
  return r.slice;
}

describe('check-in: a pick belongs to the round it was made in', () => {
  it('a pick for an earlier round does not land in the round the host asked next', () => {
    let s = slice(checkInActivity(undefined, { type: 'start', round: 'before' }, host));
    s = slice(checkInActivity(s, { type: 'round', id: 'after' }, host));
    // the phone tapped during "before"; the message arrives after the host moved on
    const late = checkInActivity(s, { type: 'pick', mood: 'rough', round: 'before' }, phone);
    const state = readCheckIn({ shared: { [CHECK_IN_KEY]: 'slice' in late ? late.slice : s }, players: phone.players } as never);
    expect(currentRound(state!)).toBe('after');
    expect(state!.picks.after).toEqual({});
  });

  it('refuses it as wrong-phase, and still takes a pick for the open round', () => {
    let s = slice(checkInActivity(undefined, { type: 'start', round: 'before' }, host));
    s = slice(checkInActivity(s, { type: 'round', id: 'after' }, host));
    expect(checkInActivity(s, { type: 'pick', mood: 'rough', round: 'before' }, phone)).toEqual({ refuse: 'wrong-phase' });
    const ok = slice(checkInActivity(s, { type: 'pick', mood: 'rough', round: 'after' }, phone)) as { picks: Record<string, Record<string, string>> };
    expect(ok.picks.after).toEqual({ p1: 'rough' });
  });
});
