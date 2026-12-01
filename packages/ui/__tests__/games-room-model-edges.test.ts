/**
 * The edges of the room's pure model: the join code, who may send which event, the exact limits,
 * what a refusal or a restore does with odd input, the join guard's defaults and the transports'
 * clean-up. The flows are in the other room tests; these pin the boundaries a mutation run found loose.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  answerProgress, applyRoomEvent, checkJoinAttempt, cleanName, createBroadcastRoomTransport, createJoinGuard, createMemoryRoomHub,
  createRoom, createRoomStore, formatJoinCode, makeJoinCode, MAX_SHARED_SIZE, recordJoinAttempt, rejectRoomEvent,
  restoreRoom, RESTORE_SEQ_JUMP, serializeRoom,
  type RoomEvent, type RoomMessage, type RoomState,
} from '../src/games/room-model.js';

afterEach(() => vi.unstubAllGlobals());

const joined = (n: number): RoomState => {
  let s = createRoom({ code: 'ABC234', hostId: 'host' });
  for (let i = 1; i <= n; i++) s = applyRoomEvent(s, { type: 'join', playerId: `p${i}`, name: `Player ${i}`, at: 1 }, `p${i}`);
  return s;
};

describe('makeJoinCode', () => {
  it('holds an alphabet of 1 to 256 characters and says so', () => {
    expect(() => makeJoinCode({ alphabet: '' })).toThrow('A join code alphabet holds 1 to 256 characters.');
    expect(() => makeJoinCode({ alphabet: 'a'.repeat(257) })).toThrow(RangeError);
    expect(makeJoinCode({ alphabet: 'a'.repeat(256), length: 4 })).toBe('aaaa');
    expect(makeJoinCode({ alphabet: 'z', length: 3 })).toBe('zzz');
  });

  it('reads a seeded random across the alphabet, the last character for a random of 1', () => {
    expect(makeJoinCode({ length: 3, alphabet: 'abc' }, () => 1)).toBe('ccc');
    expect(makeJoinCode({ length: 3, alphabet: 'abc' }, () => 0)).toBe('aaa');
    const seq = [0, 0.4, 0.7];
    let i = 0;
    expect(makeJoinCode({ length: 3, alphabet: 'abc' }, () => seq[i++] as number)).toBe('abc');
  });

  it('draws unbiased bytes by a bit mask over the alphabet, skipping those past its end', () => {
    // 10 characters need 4 bits: mask 15. 17 & 15 = 1; 26 & 15 = 10 and 15 are past the end; 3, 9 and 8 are not.
    const bytes = [17, 26, 3, 15, 9, 8, 7, 6, 5, 4, 0, 1];
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => (a.set(bytes.slice(0, a.length)), a) });
    expect(makeJoinCode({ length: 4, alphabet: '0123456789' })).toBe('1398');
  });
});

describe('formatJoinCode', () => {
  it('groups by three by default, by the size given, and leaves the code alone for a size of 0 or less', () => {
    expect(formatJoinCode('K7Q4MZ')).toBe('K7Q 4MZ');
    expect(formatJoinCode('K7Q4MZ', 2)).toBe('K7 Q4 MZ');
    expect(formatJoinCode('K7Q4MZ', 1)).toBe('K 7 Q 4 M Z');
    expect(formatJoinCode('K7Q4MZ', 0)).toBe('K7Q4MZ');
    expect(formatJoinCode('K7Q4MZ', -2)).toBe('K7Q4MZ');
  });
});

describe('cleanName', () => {
  it('cuts to 24 characters by default and to the length given', () => {
    expect(cleanName('x'.repeat(30))).toBe('x'.repeat(24));
    expect(cleanName('x'.repeat(30), 5)).toBe('xxxxx');
  });

  it('trims before it counts, collapses inner spaces and trims what the cut leaves', () => {
    expect(cleanName(`   ${'x'.repeat(24)}`)).toBe('x'.repeat(24));
    expect(cleanName(`${'x'.repeat(23)} yy`)).toBe('x'.repeat(23)); // the cut ends on a space, which goes
    expect(cleanName('  a   b \n c ')).toBe('a b c');
  });
});

describe('room events', () => {
  const state = joined(2);

  it('refuses every host step from a player as not-host', () => {
    const events: RoomEvent[] = [
      { type: 'lock', locked: true },
      { type: 'extend-code', expiresAt: 5 },
      { type: 'remove', playerId: 'p1' },
      { type: 'countdown', startsAt: 5 },
      { type: 'question', endsAt: 5 },
      { type: 'reveal', points: {} },
      { type: 'podium' },
      { type: 'close' },
      { type: 'restart' },
      { type: 'share', key: 'x', value: 1 },
    ];
    for (const event of events) expect(rejectRoomEvent(state, event, 'p1')).toBe('not-host');
    expect(rejectRoomEvent(state, { type: 'lock', locked: true }, 'host')).toBeNull();
  });

  it('says null, not nothing, when an event is fine', () => {
    for (const event of [{ type: 'lock', locked: true }, { type: 'extend-code', expiresAt: 5 }, { type: 'close' }] as RoomEvent[]) {
      expect(rejectRoomEvent(state, event, 'host')).toBeNull();
    }
  });

  it('follows the phases: podium from a question, restart from a countdown or the lobby', () => {
    const at = (phase: RoomState['phase']): RoomState => ({ ...state, phase });
    expect(rejectRoomEvent(at('question'), { type: 'podium' }, 'host')).toBeNull();
    expect(rejectRoomEvent(at('reveal'), { type: 'podium' }, 'host')).toBeNull();
    expect(rejectRoomEvent(at('lobby'), { type: 'podium' }, 'host')).toBe('wrong-phase');
    expect(rejectRoomEvent(at('countdown'), { type: 'restart' }, 'host')).toBeNull();
    expect(rejectRoomEvent(at('lobby'), { type: 'restart' }, 'host')).toBeNull();
    expect(rejectRoomEvent(at('closed'), { type: 'restart' }, 'host')).toBe('closed');
  });

  it('admits 200 players and refuses the 201st, and a smaller limit when asked', () => {
    const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, name: `Q${i}`, connected: true }));
    const join: RoomEvent = { type: 'join', playerId: 'new', name: 'New', at: 1 };
    expect(rejectRoomEvent({ ...state, players: players(199) }, join, 'new')).toBeNull();
    expect(rejectRoomEvent({ ...state, players: players(200) }, join, 'new')).toBe('full');
    expect(rejectRoomEvent({ ...state, players: players(3) }, join, 'new', { maxPlayers: 3 })).toBe('full');
  });

  it('renames and reconnects only the player who rejoins', () => {
    let s = joined(2);
    s = applyRoomEvent(s, { type: 'leave', playerId: 'p1' }, 'p1');
    s = applyRoomEvent(s, { type: 'leave', playerId: 'p2' }, 'p2');
    s = applyRoomEvent(s, { type: 'join', playerId: 'p2', name: 'Bee', at: 2 }, 'p2');
    expect(s.players).toEqual([
      { id: 'p1', name: 'Player 1', connected: false },
      { id: 'p2', name: 'Bee', connected: true },
    ]);
  });

  it('takes an extra of exactly 60,000 characters of JSON and refuses one more', () => {
    expect(MAX_SHARED_SIZE).toBe(60_000);
    const at = (n: number): RoomEvent => ({ type: 'share', key: 'x', value: 'a'.repeat(n - 2) });
    expect(rejectRoomEvent(state, at(60_000), 'host')).toBeNull();
    expect(rejectRoomEvent(state, at(60_001), 'host')).toBe('bad-share');
  });

  it('a move whose id is not a string or is empty or is too long is refused as a bad action', () => {
    const settings = { activities: { x: () => ({ slice: 1 }) } };
    const move = (id: unknown, at: unknown = 1): RoomEvent => ({ type: 'submit', playerId: 'p1', key: 'x', id, at, action: {} } as unknown as RoomEvent);
    expect(rejectRoomEvent(state, move('a'), 'p1', settings)).toBeNull();
    expect(rejectRoomEvent(state, move('a'.repeat(64)), 'p1', settings)).toBeNull();
    for (const bad of [move(5), move(''), move('a'.repeat(65)), move('a', 'now'), move('a', Number.NaN), move('a', Infinity)]) {
      expect(rejectRoomEvent(state, bad, 'p1', settings)).toBe('bad-action');
    }
  });

  it('a reducer that refuses gives its reason; one that returns nothing storable is full', () => {
    const settings = { activities: { no: () => ({ refuse: 'wrong-phase' as const }), gone: () => ({ slice: undefined }), fn: () => ({ slice: () => 1 }) } };
    const move = (key: string): RoomEvent => ({ type: 'submit', playerId: 'p1', key, id: 'm', at: 1, action: {} } as unknown as RoomEvent);
    expect(rejectRoomEvent(state, move('no'), 'p1', settings)).toBe('wrong-phase');
    expect(rejectRoomEvent(state, move('fn'), 'p1', settings)).toBe('full');
  });
});

describe('the join guard', () => {
  it('starts empty', () => {
    expect(createJoinGuard()).toEqual({ failures: [] });
  });

  it('lets a room take 30 wrong tries across sources and stops at the 30th', () => {
    const fail = (n: number) => Array.from({ length: n }).reduce<ReturnType<typeof createJoinGuard>>((g, _, i) => recordJoinAttempt(g, `s${i}`, false, 100 + i), createJoinGuard());
    expect(checkJoinAttempt(fail(29), 'new', 200)).toMatchObject({ allowed: true, left: 1 });
    expect(checkJoinAttempt(fail(30), 'new', 200)).toMatchObject({ allowed: false, reason: 'room' });
  });

  it('counts a limit under 1 as 1, and a window under 1 as 1', () => {
    const one = recordJoinAttempt(createJoinGuard(), 'a', false, 100, { perSource: 0 });
    expect(checkJoinAttempt(createJoinGuard(), 'a', 100, { perSource: 0 })).toEqual({ allowed: true, left: 1 });
    expect(checkJoinAttempt(one, 'a', 100, { perSource: 0 })).toMatchObject({ allowed: false, reason: 'source' });
    expect(checkJoinAttempt(createJoinGuard(), 'a', 100, { total: 0 })).toEqual({ allowed: true, left: 1 });
    const tiny = recordJoinAttempt(createJoinGuard(), 'a', false, 100, { windowMs: 0 });
    expect(checkJoinAttempt(tiny, 'a', 100, { perSource: 1, windowMs: 0 })).toEqual({ allowed: false, reason: 'source', retryAt: 101 });
  });
});

describe('restoring a room', () => {
  const base = () => JSON.parse(serializeRoom({ ...joined(2), seq: 7 })) as Record<string, unknown>;
  const restore = (patch: Record<string, unknown>) => restoreRoom(JSON.stringify({ ...base(), ...patch }));

  it('moves seq ahead by exactly 1,000', () => {
    expect(RESTORE_SEQ_JUMP).toBe(1_000);
    expect(restore({ seq: 5 })?.seq).toBe(1_005);
  });

  it('keeps every phase', () => {
    for (const phase of ['lobby', 'countdown', 'question', 'reveal', 'podium', 'closed']) expect(restore({ phase })?.phase).toBe(phase);
    expect(restore({ phase: 'bogus' })).toBeNull();
  });

  it('is null for text that is not a room', () => {
    for (const text of ['null', '5', '"x"', '[]', '{', '', null, undefined]) expect(restoreRoom(text as string)).toBeNull();
    expect(restore({ hostId: 5 })).toBeNull();
    expect(restore({ hostId: '' })).toBeNull();
    expect(restore({ code: 5 })).toBeNull();
    expect(restore({ players: [{ id: 5, name: 'a' }] })).toBeNull();
    expect(restore({ players: [{ id: 'a', name: 5 }] })).toBeNull();
  });

  it('refuses a number that is not finite, such as 1e999 in a clock or a score', () => {
    const text = serializeRoom(joined(1)).replace('"startsAt":null', '"startsAt":1e999');
    expect(text).toContain('1e999');
    expect(restoreRoom(text)).toBeNull();
    const scored = serializeRoom(joined(1)).replace('"scores":{"p1":0}', '"scores":{"p1":1e999}');
    expect(restoreRoom(scored)?.scores).toEqual({});
  });
});

describe('the memory hub', () => {
  // The hub delivers on a microtask, so one queued after the send runs after delivery.
  const tick = () => new Promise<void>((r) => queueMicrotask(r));

  it('stops delivering to a listener that unsubscribed', async () => {
    const hub = createMemoryRoomHub<RoomMessage>();
    const a = hub.connect();
    const b = hub.connect();
    const got: RoomMessage[] = [];
    const off = b.subscribe((m) => got.push(m));
    a.send({ kind: 'hello', from: 'x' });
    await tick();
    expect(got).toHaveLength(1);
    off();
    a.send({ kind: 'hello', from: 'y' });
    await tick();
    expect(got).toHaveLength(1);
  });

  it('a closed client hears nothing, even from a listener added after it closed', async () => {
    const hub = createMemoryRoomHub<RoomMessage>();
    const a = hub.connect();
    const b = hub.connect();
    const got: RoomMessage[] = [];
    b.subscribe((m) => got.push(m));
    b.close?.();
    b.subscribe((m) => got.push(m));
    a.send({ kind: 'hello', from: 'x' });
    await tick();
    expect(got).toEqual([]);
  });
});

describe('the broadcast transport', () => {
  class FakeChannel {
    static last: FakeChannel;
    listeners = new Map<string, Set<(e: unknown) => void>>();
    closed = false;
    posted: unknown[] = [];
    constructor(public name: string) { FakeChannel.last = this; }
    postMessage(m: unknown) { this.posted.push(m); }
    addEventListener(type: string, fn: (e: unknown) => void) { (this.listeners.get(type) ?? this.listeners.set(type, new Set()).get(type)!).add(fn); }
    removeEventListener(type: string, fn: (e: unknown) => void) { this.listeners.get(type)?.delete(fn); }
    close() { this.closed = true; }
    emit(data: unknown) { this.listeners.get('message')?.forEach((fn) => fn({ data })); }
  }

  it('hands on what arrives, stops when unsubscribed, and closes the channel', () => {
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    const transport = createBroadcastRoomTransport<RoomMessage>('room-a')!;
    const channel = FakeChannel.last;
    const got: RoomMessage[] = [];
    const off = transport.subscribe((m) => got.push(m));
    channel.emit({ kind: 'hello', from: 'x' });
    expect(got).toEqual([{ kind: 'hello', from: 'x' }]);
    off();
    expect(channel.listeners.get('message')?.size).toBe(0);
    channel.emit({ kind: 'hello', from: 'y' });
    expect(got).toHaveLength(1);
    transport.send({ kind: 'hello', from: 'z' });
    expect(channel.posted).toEqual([{ kind: 'hello', from: 'z' }]);
    expect(channel.closed).toBe(false);
    transport.close?.();
    expect(channel.closed).toBe(true);
  });
});

describe('a room kept in storage', () => {
  it('does nothing and finds nothing without storage', () => {
    for (const none of [null, undefined]) {
      const store = createRoomStore(none, 'k');
      expect(store.load()).toBeNull();
      expect(() => { store.save(joined(1)); store.clear(); }).not.toThrow();
    }
  });
});

describe('a player id that is also an Object.prototype name', () => {
  const ids = ['constructor', 'toString', 'valueOf', 'hasOwnProperty'];

  it.each(ids)('lets %s answer once, and counts it only after it has', (id) => {
    let s = createRoom({ code: 'ABC234', hostId: 'host' });
    s = applyRoomEvent(s, { type: 'join', playerId: id, name: 'Odd', at: 1 }, id);
    s = applyRoomEvent(s, { type: 'countdown', startsAt: 1 }, 'host');
    s = applyRoomEvent(s, { type: 'question', endsAt: 9 }, 'host');
    expect(answerProgress(s).answered).toBe(0);
    const answer: RoomEvent = { type: 'answer', playerId: id, value: 1, at: 2 };
    expect(rejectRoomEvent(s, answer, id)).toBeNull();
    s = applyRoomEvent(s, answer, id);
    expect(answerProgress(s).answered).toBe(1);
    expect(rejectRoomEvent(s, answer, id)).toBe('already-answered');
  });
});

describe('reveal points for a player whose id is a prototype key', () => {
  it('awards and reports the points of a player with the id `__proto__`', () => {
    let s = createRoom({ code: 'ABC234', hostId: 'host' });
    s = applyRoomEvent(s, { type: 'join', playerId: '__proto__', name: 'Proto', at: 1 }, '__proto__');
    s = applyRoomEvent(s, { type: 'countdown', startsAt: 2 }, 'host');
    s = applyRoomEvent(s, { type: 'question', endsAt: 99 }, 'host');
    const points = Object.fromEntries([['__proto__', 7]]);
    s = applyRoomEvent(s, { type: 'reveal', points }, 'host');
    expect(Object.hasOwn(s.scores, '__proto__') && s.scores['__proto__']).toBe(7);
    expect(Object.hasOwn(s.lastPoints, '__proto__') && s.lastPoints['__proto__']).toBe(7);
  });
});
