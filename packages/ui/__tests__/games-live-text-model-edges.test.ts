/**
 * The edges of typed text on a room: the exact sizes (what is kept, what is dropped, where a person is
 * stopped), what a started slice looks like, and what an approve, a spotlight or a move leaves behind.
 * `games-live-text-model.test.ts` holds the flows; this holds the boundaries a mutation run found loose.
 */
import { describe, expect, it } from 'vitest';

import {
  CLOUD_KEY, NOTES_KEY, WALL_KEY,
  cloudActivity, notesActivity, readCloud, readNotes, readWall, wallActivity,
  type CloudState, type NotesState, type WallState,
} from '../src/games/live-text-model.js';
import { MAX_SHARED_SIZE } from '../src/games/room-model.js';

const players = ['p1', 'p2', 'p3'].map((id) => ({ id, name: id, connected: true }));
const ctx = (playerId: string, host = false, at = 1) => ({ playerId, host, at, players });
const room = (key: string, slice: unknown, ids = ['p1', 'p2']) => ({ shared: { [key]: slice }, players: ids.map((id) => ({ id, name: id, connected: true })) });
const many = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));

describe('word cloud edges', () => {
  const act = cloudActivity();
  const run = (slice: unknown, action: unknown, who = 'p1', host = false) => act(slice, action, ctx(who, host));

  it('takes the least and the most words one person may send, and nothing outside 1 to 10', () => {
    expect(run(null, { type: 'start', maxWords: 1 }, 'host', true)).toEqual({ slice: { entries: [], maxWords: 1, open: true } });
    expect(run(null, { type: 'start', maxWords: 10 }, 'host', true)).toEqual({ slice: { entries: [], maxWords: 10, open: true } });
    expect(run(null, { type: 'start' }, 'host', true)).toEqual({ slice: { entries: [], maxWords: 3, open: true } });
  });

  it('reads a cloud of one word each as a cloud, and the same at ten', () => {
    expect(readCloud(room(CLOUD_KEY, { entries: [], maxWords: 1 }))).toMatchObject({ maxWords: 1 });
    expect(readCloud(room(CLOUD_KEY, { entries: [], maxWords: 10 }))).toMatchObject({ maxWords: 10 });
    // A one-word cloud lets a person send exactly one.
    const one = { entries: [], maxWords: 1, open: true };
    const after = run(one, { type: 'word', text: 'Sea' }) as { slice: CloudState };
    expect(after.slice.entries).toEqual([{ by: 'p1', text: 'Sea' }]);
    expect(run(after.slice, { type: 'word', text: 'Sun' })).toEqual({ refuse: 'bad-action' });
  });

  it('keeps who sent a word up to 64 characters and drops longer', () => {
    const long = 'p'.repeat(64);
    const tooLong = 'q'.repeat(65);
    const slice = { entries: [{ by: long, text: 'Sea' }, { by: tooLong, text: 'Sun' }], maxWords: 3, open: true };
    expect(readCloud(room(CLOUD_KEY, slice, [long, tooLong]))?.words).toEqual([{ text: 'Sea', by: long }]);
  });

  it('holds at most 600 words in the room and stops accepting at 600', () => {
    const slice = { entries: many(601, (i) => ({ by: 'p1', text: `w${i}` })), maxWords: 10, open: true };
    expect(readCloud(room(CLOUD_KEY, slice))?.entries).toHaveLength(600);
    // Everyone in the cloud is still in the room, so there is nothing to let go of.
    const crowd = many(600, (i) => ({ id: `q${i}`, name: `q${i}`, connected: true }));
    const crowded = (slice: unknown) => act(slice, { type: 'word', text: 'Sea' }, { playerId: 'p1', host: false, at: 1, players: [...players, ...crowd] });
    const full = { entries: many(600, (i) => ({ by: `q${i}`, text: `w${i}` })), maxWords: 10, open: true };
    expect(crowded(full)).toEqual({ refuse: 'full' });
    const almost = { entries: many(599, (i) => ({ by: `q${i}`, text: `w${i}` })), maxWords: 10, open: true };
    expect(crowded(almost)).toMatchObject({ slice: {} });
  });

  it('lets go of departed words only when the new word would pass the size limit: exactly at it is kept, one over is not', () => {
    // 599 departed words, `extra` of them one character longer and the last one padded (its writer's id) so the cloud with the new word is exactly `target` characters.
    const build = (tl: number, extra: number, pad: number) => {
      const entries = [...many(598, (i) => ({ by: 'g'.repeat(61) + String(i).padStart(3, '0'), text: 't'.repeat(i < extra ? tl + 1 : tl) + String(i).padStart(3, '0') })), { by: 'g'.repeat(pad), text: 'z' }];
      const slice = { entries, maxWords: 10, open: true };
      return { slice, size: JSON.stringify({ ...slice, entries: [...entries, { by: 'p1', text: 'Sea' }] }).length };
    };
    const at = (target: number) => {
      for (let tl = 1; tl <= 20; tl++) {
        const r = target - build(tl, 0, 1).size;
        if (r >= 0 && r <= 597 + 63) return build(tl, Math.min(r, 597), 1 + r - Math.min(r, 597)).slice;
      }
      throw new Error(`no padding makes ${target}`);
    };
    const fits = at(MAX_SHARED_SIZE);
    expect(JSON.stringify({ ...fits, entries: [...fits.entries, { by: 'p1', text: 'Sea' }] })).toHaveLength(MAX_SHARED_SIZE);
    expect((run(fits, { type: 'word', text: 'Sea' }) as { slice: CloudState }).slice.entries).toHaveLength(600);
    const over = at(MAX_SHARED_SIZE + 1);
    expect((run(over, { type: 'word', text: 'Sea' }) as { slice: CloudState }).slice.entries).toEqual([{ by: 'p1', text: 'Sea' }]);
  });

  it('refuses a word as full when the cloud is over the size limit and everyone in it is still here', () => {
    // 599 words from people in the room, long enough that one more passes 60,000 characters: nothing to let go of.
    const ids = many(599, (i) => `${'g'.repeat(61)}${String(i).padStart(3, '0')}`);
    const slice = { entries: ids.map((by, i) => ({ by, text: `${'t'.repeat(20)}${String(i).padStart(3, '0')}`.slice(-25) })), maxWords: 10, open: true };
    expect(JSON.stringify({ ...slice, entries: [...slice.entries, { by: 'p1', text: 'Sea' }] }).length).toBeGreaterThan(MAX_SHARED_SIZE);
    const here = [...players, ...ids.map((id) => ({ id, name: id, connected: true }))];
    expect(act(slice, { type: 'word', text: 'Sea' }, { playerId: 'p1', host: false, at: 1, players: here })).toEqual({ refuse: 'full' });
  });

  it('lets a full cloud take a word by letting go of words from phones that left (a rejoining phone gets a new id)', () => {
    const full = { entries: many(600, (i) => ({ by: i === 0 ? 'p2' : `gone${i}`, text: `w${i}` })), maxWords: 10, open: true };
    const out = run(full, { type: 'word', text: 'Sea' }) as { slice: CloudState };
    expect(out.slice.entries).toEqual([{ by: 'p2', text: 'w0' }, { by: 'p1', text: 'Sea' }]);
    // The room's size limit, not the 600 cap, is what a cloud of long ids reaches.
    const heavy = { entries: many(599, (i) => ({ by: `${'g'.repeat(60)}${i}`.slice(0, 64), text: `${'t'.repeat(20)}${i}`.slice(0, 25) })), maxWords: 10, open: true };
    expect(JSON.stringify({ ...heavy, entries: [...heavy.entries, { by: 'p1', text: 'Sea' }] }).length).toBeGreaterThan(MAX_SHARED_SIZE);
    expect((run(heavy, { type: 'word', text: 'Sea' }) as { slice: CloudState }).slice.entries).toEqual([{ by: 'p1', text: 'Sea' }]);
  });
});

describe('open wall edges', () => {
  const act = wallActivity();
  const run = (slice: unknown, action: unknown, who = 'p1', host = false, at = 1) => act(slice, action, ctx(who, host, at));
  const start = (options: Record<string, unknown> = {}) => (run(null, { type: 'start', ...options }, 'host', true) as { slice: WallState }).slice;
  const post = (s: unknown, text: string, who = 'p1', at = 1) => (run(s, { type: 'post', text }, who, false, at) as { slice: WallState }).slice;
  const hostDo = (s: unknown, action: unknown) => run(s, action, 'host', true);
  const entry = (id: string, extra: Record<string, unknown> = {}) => ({ id, text: 't', by: 'p1', at: 1, status: 'live', ...extra });
  // Everyone who wrote q0..q299 is still in the room, so only a dismissed post can be let go of.
  const crowd = many(300, (i) => ({ id: `q${i}`, name: `q${i}`, connected: true }));
  const runHere = (slice: unknown) => act(slice, { type: 'post', text: 'Hi' }, { playerId: 'p1', host: false, at: 1, players: [...players, ...crowd] });

  it('starts as exactly an empty open wall', () => {
    expect(start()).toEqual({ posts: [], moderated: true, open: true, spotlight: null, n: 0 });
    expect(start({ moderated: false })).toEqual({ posts: [], moderated: false, open: true, spotlight: null, n: 0 });
  });

  it('stops a person at five posts, the sixth is rate limited', () => {
    let s = start({ moderated: false });
    for (const text of ['One', 'Two', 'Three', 'Four', 'Five']) s = post(s, text);
    expect(s.posts).toHaveLength(5);
    expect(run(s, { type: 'post', text: 'Six' })).toEqual({ refuse: 'rate-limited' });
  });

  it('stops the room at 300 posts, and holds no more than 300', () => {
    const lots = (n: number) => ({ ...start(), n, posts: many(n, (i) => entry(`w${i}`, { by: `q${i}`, status: 'live' })) });
    expect(runHere(lots(300))).toEqual({ refuse: 'full' });
    expect(run(lots(299), { type: 'post', text: 'Hi' })).toMatchObject({ slice: {} });
    const slice = { n: 301, posts: many(301, (i) => entry(`w${i}`)) };
    expect(readWall(room(WALL_KEY, slice))?.posts).toHaveLength(300);
  });

  it('lets a full wall take a new post by letting go of the dismissed ones, which no screen shows', () => {
    const posts = many(300, (i) => entry(`w${i}`, { by: `q${i}`, status: i < 100 ? 'dismissed' : 'live' }));
    const out = runHere({ ...start({ moderated: false }), n: 300, posts }) as { slice: WallState };
    expect(out.slice.posts).toHaveLength(201);
    expect(out.slice.posts.some((p) => p.status === 'dismissed')).toBe(false);
    expect(out.slice.posts.at(-1)).toMatchObject({ id: 'w301', text: 'Hi', status: 'live' });
    // Nothing to let go of: still full.
    expect(runHere({ ...start(), n: 300, posts: posts.map((p) => ({ ...p, status: 'live' })) })).toEqual({ refuse: 'full' });
  });

  it('lets a full wall take a new post by letting go of posts from phones that left', () => {
    // A phone that rejoins gets a new id: its old posts show nowhere but still fill the 300 posts.
    const crowded = (slice: unknown) => act(slice, { type: 'post', text: 'Hi' }, { playerId: 'p1', host: false, at: 1, players: [...players, ...crowd.slice(250)] });
    const posts = many(300, (i) => entry(`w${i}`, { by: `q${i}`, status: i % 2 ? 'live' : 'review' }));
    const out = crowded({ ...start({ moderated: false }), n: 300, posts }) as { slice: WallState };
    // The 50 posts of phones still here stay; the 250 of phones that left go; the new one is added with a fresh id.
    expect(out.slice.posts.map((p) => p.id)).toEqual([...many(50, (i) => `w${250 + i}`), 'w301']);
    expect(out.slice.n).toBe(301);
    // Every post is from someone still here: nothing to let go of, still full.
    expect(crowded({ ...start(), n: 300, posts: posts.map((p, i) => ({ ...p, by: `q${i % 50 + 250}` })) })).toEqual({ refuse: 'full' });
    // The same holds at the room size limit before 300 posts.
    const long = 'x'.repeat(200);
    const fat = many(240, (i) => entry(`w${i}`, { by: `q${i}`, text: `${long}${i}` }));
    const big = crowded({ ...start({ moderated: false }), n: 240, posts: fat }) as { slice: WallState };
    expect(JSON.stringify(big.slice).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(big.slice.posts.at(-1)).toMatchObject({ id: 'w241', text: 'Hi' });
  });

  it('lets go of nothing when the new post makes the wall exactly the room size limit, and of dismissed posts at one character more', () => {
    // One live post pads the wall to the byte; a dismissed post is what a full wall would let go of.
    const wall = (pad: number) => ({
      ...start({ moderated: false }),
      n: 2,
      posts: [entry('w1', { by: 'p2', status: 'dismissed' }), entry('w2', { by: 'p2', text: 'x'.repeat(pad) })],
    });
    const after = (pad: number) => ({ ...wall(pad), n: 3, posts: [...wall(pad).posts, entry('w3', { text: 'Hi', by: 'p1' })] });
    const pad = MAX_SHARED_SIZE - JSON.stringify(after(0)).length;
    expect(JSON.stringify(after(pad)).length).toBe(MAX_SHARED_SIZE);
    const exact = run(wall(pad), { type: 'post', text: 'Hi' }) as { slice: WallState };
    expect(JSON.stringify(exact.slice).length).toBe(MAX_SHARED_SIZE);
    expect(exact.slice.posts.map((p) => p.id)).toEqual(['w1', 'w2', 'w3']);
    const over = run(wall(pad + 1), { type: 'post', text: 'Hi' }) as { slice: WallState };
    expect(over.slice.posts.map((p) => p.id)).toEqual(['w2', 'w3']);
  });

  it('lets go of dismissed posts when long posts fill the wall past the room size limit before 300 posts', () => {
    const long = 'x'.repeat(200);
    const posts = many(240, (i) => entry(`w${i}`, { by: `q${i}`, text: `${long}${i}`, status: i < 100 ? 'dismissed' : 'live' }));
    const before = { ...start({ moderated: false }), n: 240, posts };
    expect(JSON.stringify({ ...before, posts: [...posts, entry('w241', { text: 'Hi' })] }).length).toBeGreaterThan(MAX_SHARED_SIZE);
    const out = runHere(before) as { slice: WallState };
    expect(JSON.stringify(out.slice).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    expect(out.slice.posts.some((p) => p.status === 'dismissed')).toBe(false);
    expect(out.slice.posts.at(-1)).toMatchObject({ id: 'w241', text: 'Hi' });
    // Nothing dismissed to let go of: the room's limit still refuses it.
    const live = { ...before, posts: posts.map((p) => ({ ...p, status: 'live' })) };
    expect(runHere(live)).toEqual({ refuse: 'full' });
  });

  it('keeps the dismissed posts while the wall has room: only a full wall lets go of them', () => {
    const posts = many(299, (i) => entry(`w${i}`, { by: `q${i}`, status: i < 100 ? 'dismissed' : 'live' }));
    const out = run({ ...start({ moderated: false }), n: 299, posts }, { type: 'post', text: 'Hi' }) as { slice: WallState };
    expect(out.slice.posts).toHaveLength(300);
    expect(out.slice.posts.filter((p) => p.status === 'dismissed')).toHaveLength(100);
  });

  it('reads a post only when its id, text, writer, time and status are sound', () => {
    const id24 = 'i'.repeat(24);
    const id25 = 'j'.repeat(25);
    const by64 = 'b'.repeat(64);
    const by65 = 'c'.repeat(65);
    const slice = {
      n: 1,
      posts: [
        entry(id24),
        entry(id25),
        entry('a', { by: by64 }),
        entry('b', { by: by65 }),
        entry('c', { text: 5 }),
        entry('d', { status: 'bogus' }),
        entry('e', { status: undefined }),
        entry('f', { at: 'now' }),
        entry('g'),
      ],
    };
    const read = readWall(room(WALL_KEY, slice, ['p1', by64, by65]))!;
    expect(read.posts.map((p) => p.id)).toEqual([id24, 'a', 'g']);
  });

  it('keeps the spotlight as null when the room holds something else there', () => {
    const slice = { n: 2, spotlight: 7, moderated: true, open: true, posts: [entry('w1', { status: 'review' })] };
    const result = hostDo(slice, { type: 'approve', id: 'w1' }) as { slice: WallState };
    expect(result.slice.spotlight).toBeNull();
    expect(result.slice.posts[0]?.status).toBe('live');
  });

  it('spotlights only a post that is on the wall and showing', () => {
    let s = start({ moderated: false });
    s = post(s, 'One');
    expect(hostDo(s, { type: 'spotlight', id: 'w9' })).toEqual({ refuse: 'bad-action' }); // not on the wall, another is live
    expect(hostDo(s, { type: 'spotlight', id: 'w1' })).toMatchObject({ slice: { spotlight: 'w1' } });
    const queued = post(start(), 'Two');
    expect(hostDo(queued, { type: 'spotlight', id: 'w1' })).toEqual({ refuse: 'bad-action' }); // on the wall, not showing
  });

  it('does not spotlight a post whose author has left: every screen hides it, so the spotlight would be invisible', () => {
    const s = post(start({ moderated: false }), 'One', 'gone');
    expect(hostDo(s, { type: 'spotlight', id: 'w1' })).toEqual({ refuse: 'bad-action' });
    const here = post(start({ moderated: false }), 'One', 'p1');
    expect(hostDo(here, { type: 'spotlight', id: 'w1' })).toMatchObject({ slice: { spotlight: 'w1' } });
  });

  it('approves, and dismisses, only a post that is on the wall', () => {
    let s = start({ moderated: false });
    s = post(s, 'One');
    expect(hostDo(s, { type: 'approve', id: 'w9' })).toEqual({ refuse: 'bad-action' });
    expect(hostDo(s, { type: 'dismiss', id: 'w9' })).toEqual({ refuse: 'bad-action' });
  });

  it('approving the spotlit post keeps the spotlight on it; only dismissing puts it down', () => {
    let s = start({ moderated: false });
    s = post(s, 'One');
    const lit = (hostDo(s, { type: 'spotlight', id: 'w1' }) as { slice: WallState }).slice;
    expect((hostDo(lit, { type: 'approve', id: 'w1' }) as { slice: WallState }).slice.spotlight).toBe('w1');
    expect((hostDo(lit, { type: 'dismiss', id: 'w1' }) as { slice: WallState }).slice.spotlight).toBeNull();
  });
});

describe('note board edges', () => {
  const COLUMNS = [{ id: 'now', label: 'Now' }, { id: 'later', label: 'Later' }];
  const act = notesActivity();
  const run = (slice: unknown, action: unknown, who = 'p1', host = false, at = 1) => act(slice, action, ctx(who, host, at));
  const start = (columns: unknown = COLUMNS) => run(null, { type: 'start', columns }, 'host', true);
  const begin = () => (start() as { slice: NotesState }).slice;
  const add = (s: unknown, column: string, text: string, who = 'p1', at = 1) => (run(s, { type: 'add', column, text }, who, false, at) as { slice: NotesState }).slice;
  const note = (id: string, extra: Record<string, unknown> = {}) => ({ id, column: 'now', text: 't', by: 'p1', at: 1, ...extra });

  it('starts as exactly an empty open board with the columns it was given', () => {
    expect(start()).toEqual({ slice: { columns: COLUMNS, notes: [], moves: [], open: true, n: 0 } });
  });

  it('takes six columns, not seven, and a label of 40 characters, not 41', () => {
    const six = many(6, (i) => ({ id: `c${i}`, label: `C${i}` }));
    expect(start(six)).toMatchObject({ slice: { columns: six } });
    expect(start([...six, { id: 'c6', label: 'C6' }])).toEqual({ refuse: 'bad-action' });
    const l40 = 'l'.repeat(40);
    expect(start([{ id: 'a', label: l40 }, COLUMNS[1]])).toMatchObject({ slice: { columns: [{ id: 'a', label: l40 }, COLUMNS[1]] } });
    expect(start([{ id: 'a', label: 'l'.repeat(41) }, COLUMNS[1]])).toEqual({ refuse: 'bad-action' });
  });

  it('stops a person at ten notes, the eleventh is rate limited, and the room at 200', () => {
    let s = begin();
    for (let i = 0; i < 10; i++) s = add(s, 'now', `Note ${i}`);
    expect(s.notes).toHaveLength(10);
    expect(run(s, { type: 'add', column: 'now', text: 'Eleven' })).toEqual({ refuse: 'rate-limited' });
    const lots = (n: number) => ({ ...begin(), n, notes: many(n, (i) => note(`n${i}`, { by: `q${i}` })) });
    const crowd = many(200, (i) => ({ id: `q${i}`, name: `q${i}`, connected: true }));
    const crowded = (slice: unknown) => act(slice, { type: 'add', column: 'now', text: 'Hi' }, { playerId: 'p1', host: false, at: 1, players: [...players, ...crowd] });
    expect(crowded(lots(200))).toEqual({ refuse: 'full' });
    expect(run(lots(199), { type: 'add', column: 'now', text: 'Hi' })).toMatchObject({ slice: {} });
  });

  it('lets a full board take a note by letting go of notes from phones that left, and their moves', () => {
    const notes = [...many(199, (i) => note(`n${i}`, { by: `q${i}` })), note('n199', { by: 'p2' })];
    const full = { ...begin(), n: 200, notes, moves: [{ id: 'n0', column: 'later', at: 1 }, { id: 'n199', column: 'later', at: 2 }] };
    const out = (run(full, { type: 'add', column: 'now', text: 'Hi' }) as { slice: NotesState }).slice;
    expect(out.notes.map((n) => n.id)).toEqual(['n199', 'n201']);
    expect(out.moves).toEqual([{ id: 'n199', column: 'later', at: 2 }]);
    expect(out.n).toBe(201);
    // Nothing is let go of while the board has room.
    const room199 = { ...full, notes: notes.slice(1), moves: [] };
    expect((run(room199, { type: 'add', column: 'now', text: 'Hi' }) as { slice: NotesState }).slice.notes).toHaveLength(200);
  });

  it('lets a board at the room size limit take a note by letting go of notes from phones that left, and refuses when everyone is still here', () => {
    const long = 'x'.repeat(140);
    const id = (i: number) => `${'g'.repeat(60)}${String(i).padStart(4, '0')}`;
    const notes = many(150, (i) => note(`n${i}`, { by: id(i), text: long }));
    const base = { ...begin(), n: 150, notes, moves: notes.map((n) => ({ id: n.id, column: 'later', at: 1 })) };
    const withHi = (s: NotesState) => JSON.stringify({ ...s, notes: [...s.notes, note('n151', { text: 'Hi' })], n: 151 }).length;
    // Under the room's limit now, over it by one byte once the new note is in.
    const pad = MAX_SHARED_SIZE + 1 - withHi(base);
    const gone = { ...base, notes: [{ ...notes[0], text: long + 'y'.repeat(pad) }, ...notes.slice(1)] };
    expect(JSON.stringify(gone).length).toBeLessThan(MAX_SHARED_SIZE);
    expect(withHi(gone)).toBe(MAX_SHARED_SIZE + 1);
    // Exactly at the limit still fits: nothing is let go of, and the note is taken.
    const exact = { ...gone, notes: [{ ...notes[0], text: long + 'y'.repeat(pad - 1) }, ...notes.slice(1)] };
    expect(withHi(exact)).toBe(MAX_SHARED_SIZE);
    const kept = run(exact, { type: 'add', column: 'now', text: 'Hi' }) as { slice: NotesState };
    expect(kept.slice.notes).toHaveLength(151);
    expect(JSON.stringify(kept.slice).length).toBe(MAX_SHARED_SIZE);
    const out = (run(gone, { type: 'add', column: 'now', text: 'Hi' }) as { slice: NotesState }).slice;
    expect(out.notes.map((n) => n.id)).toEqual(['n151']);
    expect(out.moves).toEqual([]);
    expect(JSON.stringify(out).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
    // Everyone is still here: nothing to let go of, so the room is full.
    const here = many(150, (i) => ({ id: id(i), name: 'n', connected: true }));
    expect(act(gone, { type: 'add', column: 'now', text: 'Hi' }, { playerId: 'p1', host: false, at: 1, players: [...players, ...here] })).toEqual({ refuse: 'full' });
  });

  it('holds at most 200 notes', () => {
    const slice = { ...begin(), n: 201, notes: many(201, (i) => note(`n${i}`)) };
    expect(readNotes(room(NOTES_KEY, slice))?.notes).toHaveLength(200);
  });

  it('keeps the latest 200 moves, then appends the new one (201 stored)', () => {
    const slice = { ...begin(), notes: [note('n1')], moves: many(201, (i) => ({ id: `m${i}`, column: 'later', at: i })) };
    const moved = run(slice, { type: 'move', id: 'n1', column: 'later' }, 'p2', false, 500) as { slice: NotesState };
    expect(moved.slice.moves).toHaveLength(201); // 200 kept, plus this one
    expect(moved.slice.moves.at(-1)).toEqual({ id: 'n1', column: 'later', at: 500 });
  });

  it('reads a note only when its id, text, writer and time are sound, and a move only when its id is', () => {
    const id24 = 'i'.repeat(24);
    const id25 = 'j'.repeat(25);
    const by64 = 'b'.repeat(64);
    const by65 = 'c'.repeat(65);
    const slice = {
      ...begin(),
      n: 9,
      notes: [note(id24), note(id25), note('a', { by: by64 }), note('b', { by: by65 }), note('c', { text: 5 }), note('d', { at: 'now' }), note('e')],
      moves: [{ id: id24, column: 'later', at: 2 }, { id: id25, column: 'later', at: 2 }, { id: 'a', column: 'later', at: 'now' }],
    };
    const read = readNotes(room(NOTES_KEY, slice, ['p1', by64, by65]))!;
    expect(read.notes.map((n) => n.id)).toEqual([id24, 'a', 'e']);
    expect(read.moves).toEqual([{ id: id24, column: 'later', at: 2 }]);
  });

  it('keeps one move for each note, and moves a note that is on the board among others', () => {
    let s = add(begin(), 'now', 'First');
    s = add(s, 'now', 'Second', 'p2');
    s = (run(s, { type: 'move', id: 'n1', column: 'later' }, 'p3', false, 5) as { slice: NotesState }).slice;
    s = (run(s, { type: 'move', id: 'n2', column: 'later' }, 'p3', false, 6) as { slice: NotesState }).slice;
    expect(s.moves).toEqual([{ id: 'n1', column: 'later', at: 5 }, { id: 'n2', column: 'later', at: 6 }]);
    s = (run(s, { type: 'move', id: 'n1', column: 'now' }, 'p3', false, 7) as { slice: NotesState }).slice;
    expect(s.moves).toEqual([{ id: 'n2', column: 'later', at: 6 }, { id: 'n1', column: 'now', at: 7 }]);
    // A move of a note that is not on the board is refused even when others are.
    expect(run(s, { type: 'move', id: 'n9', column: 'later' })).toEqual({ refuse: 'bad-action' });
  });
});

describe('open wall: a host move at the room size limit lets go of posts from phones that left', () => {
  const act = wallActivity();
  const host = (slice: unknown, action: unknown) => act(slice, action, ctx('host', true));
  const entry = (id: string, extra: Record<string, unknown> = {}) => ({ id, text: 't', by: 'p1', at: 1, status: 'live', ...extra });
  // 'gone' is not in the room: its post pads the wall to the byte and is shown nowhere.
  const wall = (pad: number, extra: Record<string, unknown> = {}) => ({
    posts: [entry('w1', { by: 'gone', text: 'x'.repeat(pad) }), entry('w2')],
    moderated: false, open: true, spotlight: null, n: 2, ...extra,
  });
  const size = (s: unknown) => JSON.stringify(s).length;
  const ids = (r: unknown) => (r as { slice: WallState }).slice.posts.map((p) => p.id);

  it.each([
    ['dismiss', { type: 'dismiss', id: 'w2' }],
    ['open off', { type: 'open', on: false }],
    ['spotlight', { type: 'spotlight', id: 'w2' }],
  ])('%s: keeps everything when the result is exactly the limit, lets go of departed posts at one more', (_n, action) => {
    const grown = (pad: number) => (host(wall(0), action) as { slice: unknown }).slice && size((host(wall(pad), action) as { slice: unknown }).slice);
    const pad = MAX_SHARED_SIZE - (grown(0) as number);
    expect(grown(pad)).toBe(MAX_SHARED_SIZE);
    expect(ids(host(wall(pad), action))).toEqual(['w1', 'w2']);
    const over = host(wall(pad + 1), action) as { slice: WallState };
    expect(ids(over)).toEqual(['w2']);
    expect(size(over.slice)).toBeLessThanOrEqual(MAX_SHARED_SIZE);
  });

  it('still dismisses the post, and puts the spotlight down, when it lets go of others', () => {
    const lit = wall(MAX_SHARED_SIZE - 150, { spotlight: 'w2' });
    const out = host(lit, { type: 'dismiss', id: 'w2' }) as { slice: WallState };
    expect(out.slice.posts).toEqual([entry('w2', { status: 'dismissed' })]);
    expect(out.slice.spotlight).toBeNull();
  });

  it('lets go of nothing while the wall has room', () => {
    expect(ids(host(wall(10), { type: 'dismiss', id: 'w2' }))).toEqual(['w1', 'w2']);
  });
});
