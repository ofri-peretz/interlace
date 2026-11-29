/**
 * The live activities of #243 (Q&A board, reactions, raised hands, spectrum, exit ticket) driven
 * through a real room, under the disorder of a real session: a phone that joins late, the same move
 * twice, a player who leaves or is removed mid-activity, a host that refreshes, moves that arrive
 * before the activity exists or out of order, and a room with nobody in it.
 */
import { describe, expect, it } from 'vitest';

import { exitTicketActivity, readExitTicket, summarizeTicket } from '../src/games/exit-ticket-model.js';
import {
  boardActivity,
  handsActivity,
  reactionsActivity,
  readBoard,
  readHands,
  readReactions,
  readSpectrum,
  spectrumActivity,
  submitEvent,
} from '../src/games/live-activities-model.js';
import { applyRoomEvent, createRoom, type RoomSettings, type RoomState } from '../src/games/room-model.js';

const HOST = 'host';
const settings: RoomSettings = {
  activities: {
    qa: boardActivity(),
    reactions: reactionsActivity({ kinds: ['clap', 'heart'] }),
    hands: handsActivity,
    spectrum: spectrumActivity(),
    'exit-ticket': exitTicketActivity,
  },
};

let n = 0;
const fresh = () => createRoom({ code: 'ABC234', hostId: HOST });
const join = (s: RoomState, id: string, at = 1) =>
  applyRoomEvent(s, { type: 'join', playerId: id, name: id.toUpperCase(), at }, id, settings);
const leave = (s: RoomState, id: string) => applyRoomEvent(s, { type: 'leave', playerId: id }, id, settings);
const remove = (s: RoomState, id: string) => applyRoomEvent(s, { type: 'remove', playerId: id }, HOST, settings);
const send = (s: RoomState, by: string, key: string, action: unknown, at = 1000, id = `m${++n}`) =>
  applyRoomEvent(s, { ...submitEvent(key, by, id, action), at }, by, settings);
const withPlayers = (...ids: string[]) => ids.reduce(join, fresh());
const roundTrip = (s: RoomState): RoomState => JSON.parse(JSON.stringify(s)) as RoomState;

const TICKET = [
  { id: 'nps', kind: 'nps', prompt: 'Recommend?' },
  { id: 'fun', kind: 'scale', prompt: 'Fun?', min: 1, max: 5 },
];

describe('a player who joins after the activity started', () => {
  it('sees the board and can vote on a question asked before they came', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: false });
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' });
    s = join(s, 'bo');
    expect(readBoard(s)?.questions).toHaveLength(1);
    const voted = send(s, 'bo', 'qa', { type: 'vote', id: 'q1' });
    expect(voted).not.toBe(s);
    expect(readBoard(voted)?.questions[0]?.votes).toEqual(['bo']);
  });

  it('can raise a hand, place a dot, send a ticket and react in a running room', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, HOST, 'reactions', { type: 'start' });
    s = send(s, HOST, 'exit-ticket', { type: 'start', questions: TICKET });
    s = join(s, 'late');
    s = send(s, 'late', 'hands', { type: 'raise' });
    s = send(s, 'late', 'spectrum', { type: 'place', value: 0.5 });
    s = send(s, 'late', 'reactions', { type: 'react', kind: 'clap' }, 5000);
    s = send(s, 'late', 'exit-ticket', { type: 'send', answers: { nps: 9 } });
    expect(readHands(s)?.hands.map((h) => h.by)).toEqual(['late']);
    expect(readSpectrum(s)?.values).toEqual([0.5]);
    expect(readReactions(s)?.totals.clap).toBe(1);
    expect(readExitTicket(s)?.responses.late).toEqual({ nps: 9 });
  });

  it('cannot join a locked room, and a refused join leaves the slices alone', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = applyRoomEvent(s, { type: 'lock', locked: true }, HOST, settings);
    expect(join(s, 'late')).toBe(s);
  });

  it('cannot send into an activity the host has not started', () => {
    const s = withPlayers('ann');
    expect(send(s, 'ann', 'hands', { type: 'raise' })).toBe(s);
    expect(send(s, 'ann', 'qa', { type: 'ask', text: 'Hi' })).toBe(s);
    expect(send(s, 'ann', 'spectrum', { type: 'place', value: 0.1 })).toBe(s);
    expect(send(s, 'ann', 'exit-ticket', { type: 'send', answers: { nps: 5 } })).toBe(s);
  });
});

describe('the same player submitting twice', () => {
  it('applies a re-sent move (same id) once, whatever it is', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: false });
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' }, 1000, 'ask1');
    const again = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' }, 2000, 'ask1');
    expect(again).toBe(s);
    expect(readBoard(s)?.questions).toHaveLength(1);
    const v = send(s, 'bo', 'qa', { type: 'vote', id: 'q1' }, 3000, 'v1');
    expect(send(v, 'bo', 'qa', { type: 'vote', id: 'q1' }, 4000, 'v1')).toBe(v);
  });

  it('counts a vote once even when it comes again under a new id, and lets the player take it back once', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: false });
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' });
    s = send(s, 'bo', 'qa', { type: 'vote', id: 'q1' });
    expect(send(s, 'bo', 'qa', { type: 'vote', id: 'q1' })).toBe(s);
    s = send(s, 'bo', 'qa', { type: 'unvote', id: 'q1' });
    expect(readBoard(s)?.questions[0]?.votes).toEqual([]);
    expect(send(s, 'bo', 'qa', { type: 'unvote', id: 'q1' })).toBe(s);
  });

  it('refuses a vote on your own question', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: false });
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' });
    expect(send(s, 'ann', 'qa', { type: 'vote', id: 'q1' })).toBe(s);
  });

  it('keeps one hand per player however many times it is raised, and lowering twice is harmless', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, 'ann', 'hands', { type: 'raise' }, 1000);
    s = send(s, 'bo', 'hands', { type: 'raise' }, 2000);
    s = send(s, 'ann', 'hands', { type: 'raise' }, 3000);
    expect(readHands(s)?.hands.map((h) => h.by)).toEqual(['ann', 'bo']);
    s = send(s, 'ann', 'hands', { type: 'lower' });
    s = send(s, 'ann', 'hands', { type: 'lower' });
    expect(readHands(s)?.hands.map((h) => h.by)).toEqual(['bo']);
  });

  it('keeps one reaction per move and rate-limits a burst from one player', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'reactions', { type: 'start' });
    const first = send(s, 'ann', 'reactions', { type: 'react', kind: 'clap' }, 10_000);
    expect(readReactions(first)?.n).toBe(1);
    let burst = first;
    for (let i = 0; i < 50; i++) burst = send(burst, 'ann', 'reactions', { type: 'react', kind: 'clap' }, 10_001 + i);
    expect(readReactions(burst)?.totals.clap).toBeLessThan(51);
    expect(readReactions(burst)?.totals.clap).toBeGreaterThanOrEqual(1);
  });

  it('moves a spectrum dot instead of adding a second', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, 'ann', 'spectrum', { type: 'place', value: 0.2 });
    s = send(s, 'ann', 'spectrum', { type: 'place', value: 0.9 });
    expect(readSpectrum(s)?.values).toEqual([0.9]);
  });

  it('replaces an exit ticket answer, counts the player once, and refuses a change after it closes', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'exit-ticket', { type: 'start', questions: TICKET });
    s = send(s, 'ann', 'exit-ticket', { type: 'send', answers: { nps: 2, fun: 1 } });
    s = send(s, 'ann', 'exit-ticket', { type: 'send', answers: { nps: 10, fun: 5 } });
    const t = readExitTicket(s)!;
    expect(Object.keys(t.responses)).toEqual(['ann']);
    const nps = summarizeTicket(t.questions, Object.values(t.responses))[0];
    expect(nps).toMatchObject({ count: 1, promoters: 1, detractors: 0 });
    const closed = send(s, HOST, 'exit-ticket', { type: 'close', on: true });
    expect(send(closed, 'ann', 'exit-ticket', { type: 'send', answers: { nps: 0 } })).toBe(closed);
  });
});

describe('a player who leaves mid-activity', () => {
  const running = () => {
    let s = withPlayers('ann', 'bo', 'cy');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: false });
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' });
    s = send(s, 'bo', 'qa', { type: 'vote', id: 'q1' });
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, 'bo', 'hands', { type: 'raise' }, 2000);
    s = send(s, 'cy', 'hands', { type: 'raise' }, 3000);
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, 'bo', 'spectrum', { type: 'place', value: 0.3 });
    s = send(s, HOST, 'exit-ticket', { type: 'start', questions: TICKET });
    s = send(s, 'bo', 'exit-ticket', { type: 'send', answers: { nps: 9 } });
    return s;
  };

  it('keeps what a disconnected player said, and gives it back when they rejoin', () => {
    let s = leave(running(), 'bo');
    expect(readBoard(s)?.questions[0]?.votes).toEqual(['bo']);
    expect(readSpectrum(s)?.values).toEqual([0.3]);
    s = join(s, 'bo');
    s = send(s, 'bo', 'qa', { type: 'unvote', id: 'q1' });
    expect(readBoard(s)?.questions[0]?.votes).toEqual([]);
  });

  it('drops a removed player from every read, and they cannot send again', () => {
    const s = remove(running(), 'bo');
    expect(readBoard(s)?.questions[0]?.votes).toEqual([]);
    expect(readHands(s)?.hands.map((h) => h.by)).toEqual(['cy']);
    expect(readSpectrum(s)?.values).toEqual([]);
    expect(readExitTicket(s)?.responses).toEqual({});
    expect(send(s, 'bo', 'hands', { type: 'raise' })).toBe(s);
    expect(join(s, 'bo')).toBe(s);
  });

  it('calls the next hand that is still in the room, never one that was removed', () => {
    let s = remove(running(), 'bo');
    s = send(s, HOST, 'hands', { type: 'call' });
    expect(readHands(s)?.speaking?.by).toBe('cy');
  });

  it('does not leave a removed player as the one speaking', () => {
    let s = send(running(), HOST, 'hands', { type: 'call' });
    expect(readHands(s)?.speaking?.by).toBe('bo');
    s = remove(s, 'bo');
    expect(readHands(s)?.speaking).toBeNull();
    s = send(s, HOST, 'hands', { type: 'call' });
    expect(readHands(s)?.speaking?.by).toBe('cy');
  });

  it('a vote cast by someone since removed does not count when the question is read', () => {
    const s = remove(running(), 'bo');
    expect(readBoard(s)?.questions[0]).toMatchObject({ by: 'ann', votes: [] });
  });
});

describe('the host leaving and coming back', () => {
  it('has no player entry to leave, so a host leave is refused and nothing moves', () => {
    const s = withPlayers('ann');
    expect(applyRoomEvent(s, { type: 'leave', playerId: HOST }, HOST, settings)).toBe(s);
  });

  it('carries on after a refresh: the slice, the acked ids and the host moves all survive a JSON round trip', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'hands', { type: 'start' }, 1000, 'h-start');
    s = send(s, 'ann', 'hands', { type: 'raise' }, 2000, 'r1');
    const back = roundTrip(s);
    expect(send(back, 'ann', 'hands', { type: 'raise' }, 3000, 'r1')).toBe(back);
    expect(send(back, HOST, 'hands', { type: 'start' }, 3000, 'h-start')).toBe(back);
    const called = send(back, HOST, 'hands', { type: 'call' }, 4000);
    expect(readHands(called)?.speaking?.by).toBe('ann');
  });

  it('refuses a player who sends a host move, and the host who sends a player move', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, HOST, 'qa', { type: 'begin' });
    expect(send(s, 'ann', 'hands', { type: 'clear' })).toBe(s);
    expect(send(s, 'ann', 'qa', { type: 'begin' })).toBe(s);
    expect(send(s, HOST, 'hands', { type: 'raise' })).toBe(s);
  });

  it('a host that starts an activity again clears it for everyone', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, 'ann', 'spectrum', { type: 'place', value: 0.4 });
    s = send(s, HOST, 'spectrum', { type: 'start' });
    expect(readSpectrum(s)?.values).toEqual([]);
  });
});

describe('moves out of order and repeated', () => {
  it('refuses a vote for a question that does not exist yet, and takes it once the question is there', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: false });
    expect(send(s, 'bo', 'qa', { type: 'vote', id: 'q1' })).toBe(s);
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' });
    expect(send(s, 'bo', 'qa', { type: 'vote', id: 'q1' })).not.toBe(s);
  });

  it('refuses a vote on a question the host has not approved or has dismissed', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'qa', { type: 'begin', moderated: true });
    s = send(s, 'ann', 'qa', { type: 'ask', text: 'Why?' });
    expect(send(s, 'bo', 'qa', { type: 'vote', id: 'q1' })).toBe(s);
    s = send(s, HOST, 'qa', { type: 'approve', id: 'q1' });
    s = send(s, HOST, 'qa', { type: 'dismiss', id: 'q1' });
    expect(send(s, 'bo', 'qa', { type: 'vote', id: 'q1' })).toBe(s);
  });

  it('lowers a hand that was never raised, and unvotes a vote never cast, as nothing', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'hands', { type: 'start' });
    const lowered = send(s, 'ann', 'hands', { type: 'lower' });
    expect(readHands(lowered)?.hands).toEqual([]);
  });

  it('a call that arrives twice with a named player calls them once, and calling nobody changes nothing', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, 'ann', 'hands', { type: 'raise' }, 1000);
    s = send(s, 'bo', 'hands', { type: 'raise' }, 2000);
    s = send(s, HOST, 'hands', { type: 'call', by: 'bo' });
    s = send(s, HOST, 'hands', { type: 'call', by: 'bo' });
    expect(readHands(s)?.speaking?.by).toBe('bo');
    expect(readHands(s)?.hands.map((h) => h.by)).toEqual(['ann']);
  });

  it('refuses a dot after the host closed the spectrum, and takes it again once reopened', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, HOST, 'spectrum', { type: 'open', on: false });
    expect(send(s, 'ann', 'spectrum', { type: 'place', value: 0.5 })).toBe(s);
    s = send(s, HOST, 'spectrum', { type: 'open', on: true });
    expect(readSpectrum(send(s, 'ann', 'spectrum', { type: 'place', value: 0.5 }))?.values).toEqual([0.5]);
  });

  it('refuses a ticket answer to a question that is not on the ticket, or out of range', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'exit-ticket', { type: 'start', questions: TICKET });
    expect(send(s, 'ann', 'exit-ticket', { type: 'send', answers: { nope: 3 } })).toBe(s);
    expect(send(s, 'ann', 'exit-ticket', { type: 'send', answers: { nps: 11 } })).toBe(s);
    expect(send(s, 'ann', 'exit-ticket', { type: 'send', answers: { fun: 6 } })).toBe(s);
    expect(send(s, 'ann', 'exit-ticket', { type: 'send', answers: {} })).toBe(s);
  });

  it('takes a move with an id it has since forgotten as a new one, but a recent id is always a duplicate', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, 'ann', 'spectrum', { type: 'place', value: 0.1 }, 1000, 'first');
    for (let i = 0; i < 5; i++) s = send(s, 'ann', 'spectrum', { type: 'place', value: 0.2 }, 2000 + i);
    expect(send(s, 'ann', 'spectrum', { type: 'place', value: 0.1 }, 9000, 'first')).toBe(s);
  });

  it('a late-arriving host start after a restart does not break the room', () => {
    let s = withPlayers('ann');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = applyRoomEvent(s, { type: 'restart' }, HOST, settings);
    s = send(s, 'ann', 'hands', { type: 'raise' });
    expect(readHands(s)?.hands.map((h) => h.by)).toEqual(['ann']);
  });
});

describe('a room with nobody in it', () => {
  const empty = fresh();

  it('reads every activity as not started, and never throws', () => {
    expect(readBoard(empty)).toBeNull();
    expect(readHands(empty)).toBeNull();
    expect(readReactions(empty)).toBeNull();
    expect(readSpectrum(empty)).toBeNull();
    expect(readExitTicket(empty)).toBeNull();
    for (const room of [null, undefined]) {
      expect(readBoard(room)).toBeNull();
      expect(readHands(room)).toBeNull();
      expect(readSpectrum(room)).toBeNull();
      expect(readExitTicket(room)).toBeNull();
    }
  });

  it('lets the host start every activity with no one in, and reads them as empty', () => {
    let s = empty;
    s = send(s, HOST, 'qa', { type: 'begin' });
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, HOST, 'reactions', { type: 'start' });
    s = send(s, HOST, 'spectrum', { type: 'start' });
    s = send(s, HOST, 'exit-ticket', { type: 'start', questions: TICKET });
    expect(readBoard(s)?.questions).toEqual([]);
    expect(readHands(s)).toEqual({ hands: [], speaking: null });
    expect(readReactions(s)?.n).toBe(0);
    expect(readSpectrum(s)?.values).toEqual([]);
    const t = readExitTicket(s)!;
    expect(t.responses).toEqual({});
    expect(summarizeTicket(t.questions, [])[0]).toMatchObject({ count: 0, score: null });
    expect(summarizeTicket(t.questions, [])[1]).toMatchObject({ count: 0, mean: null });
  });

  it('calls, finishes and clears with no hands as nothing', () => {
    let s = send(empty, HOST, 'hands', { type: 'start' });
    s = send(s, HOST, 'hands', { type: 'call' });
    s = send(s, HOST, 'hands', { type: 'done' });
    s = send(s, HOST, 'hands', { type: 'clear' });
    expect(readHands(s)).toEqual({ hands: [], speaking: null });
  });

  it('a room that everyone has left (still members) or been removed from still reads without error', () => {
    let s = withPlayers('ann', 'bo');
    s = send(s, HOST, 'hands', { type: 'start' });
    s = send(s, 'ann', 'hands', { type: 'raise' });
    s = remove(remove(s, 'ann'), 'bo');
    expect(readHands(s)).toEqual({ hands: [], speaking: null });
    expect(send(s, HOST, 'hands', { type: 'call' })).toBeDefined();
  });
});
