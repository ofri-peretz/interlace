/**
 * Closing writes `"open":false` (a corners lock writes the same), one character longer than `"open":true`, and
 * the room refuses a slice over `MAX_SHARED_SIZE`. A room the players who left had filled to the limit (a phone
 * that rejoins gets a new id) left the host unable to close it: every close was refused as full. A close lets
 * what players no longer in the room hold go, as `place`, `pick` and `word` do, and only when it would not fit.
 */
import { describe, expect, it } from 'vitest';

import { CORNERS_KEY, cornersActivity } from '../src/games/debate-corners-model.js';
import { SPECTRUM_KEY, spectrumActivity } from '../src/games/live-activities-model.js';
import { CLOUD_KEY, cloudActivity } from '../src/games/live-text-model.js';
import { MAX_SHARED_SIZE, applyRoomEvent, createRoom, rejectRoomEvent, type RoomState } from '../src/games/room-model.js';

type Filler = { n: number };
interface Case {
  name: string;
  key: string;
  activity: ReturnType<typeof cloudActivity>;
  action: Record<string, unknown>;
  /** The slice as the room stores it: ann's own entry, then one per filler (players who left). */
  build: (fillers: Filler[], open: boolean) => unknown;
  /** The cost in characters of one filler, within [min, max], and how to size one to a cost. */
  min: number;
  max: number;
  /** What a filler of this cost looks like, built into the slice by `build`. */
  cost: (c: number) => Filler & Record<string, unknown>;
  /** The ids (or entry texts) the slice holds after the close. */
  held: (slice: any) => unknown[];
  own: unknown;
}

const OH = JSON.stringify({ by: '', text: '' }).length + 1;
const keyOf = (n: number, k: number) => String.fromCharCode(0x4e00 + n).padEnd(k, 'p');
const corners = [{ id: 'a', label: 'Agree' }, { id: 'b', label: 'Disagree' }];

const cases: Case[] = [
  {
    name: 'word cloud open',
    key: CLOUD_KEY,
    activity: cloudActivity(),
    action: { type: 'open', on: false },
    build: (f, open) => ({ entries: [{ by: 'ann', text: 'mine' }, ...f.map((x: any) => x.e)], maxWords: 3, open }),
    min: OH + 2,
    max: OH + 124,
    cost: (c) => {
      const by = Math.min(64, c - OH - 1);
      return { n: 0, e: { by: 'g'.repeat(by), text: 'w'.repeat(c - OH - by) } };
    },
    held: (s) => s.entries.map((e: { by: string }) => e.by),
    own: 'ann',
  },
  {
    name: 'spectrum open',
    key: SPECTRUM_KEY,
    activity: spectrumActivity(),
    action: { type: 'open', on: false },
    build: (f, open) => ({ placed: { ann: 40, ...Object.fromEntries(f.map((x: any) => [x.k, 5])) }, open }),
    min: 6,
    max: 69,
    cost: (c) => ({ n: 0, k: c - 5 }),
    held: (s) => Object.keys(s.placed),
    own: 'ann',
  },
  {
    name: 'corners lock',
    key: CORNERS_KEY,
    activity: cornersActivity as never,
    action: { type: 'lock', on: true },
    build: (f, open) => ({
      statement: 'S',
      corners,
      picks: { ann: 'a', ...Object.fromEntries(f.map((x: any) => [x.k, 'a'])) },
      open,
      speaking: null,
    }),
    min: 8,
    max: 71,
    cost: (c) => ({ n: 0, k: c - 7 }),
    held: (s) => Object.keys(s.picks),
    own: 'ann',
  },
];

/** A room whose slice is, once the host closes it, exactly `target` long: ann's entry plus players who left. */
function roomLanding(c: Case, target: number): RoomState {
  const settings = { activities: { [c.key]: c.activity } };
  let r = createRoom({ code: 'K7Q4MZ', hostId: 'host' });
  r = applyRoomEvent(r, { type: 'join', playerId: 'ann', name: 'Ann' }, 'ann', settings);
  const fillers: any[] = [];
  const size = () => JSON.stringify(c.build(fillers, false)).length;
  const add = (cost: number) => {
    const f = c.cost(cost);
    // Object keys (spectrum, corners) are unique; entries (cloud) are told apart by their own text.
    if ('k' in f) f.k = keyOf(fillers.length, f.k as number);
    fillers.push(f);
  };
  for (let rem = target - size(); ; rem = target - size()) {
    if (rem <= c.max) {
      add(rem);
      break;
    }
    add(rem - c.max >= c.min ? c.max : rem - c.min);
  }
  expect(size()).toBe(target);
  return { ...r, shared: { [c.key]: c.build(fillers, true) } };
}

describe.each(cases)('closing at the room size limit: $name', (c) => {
  const settings = { activities: { [c.key]: c.activity } };
  const close = { type: 'submit', playerId: 'host', id: 'c1', key: c.key, action: c.action, at: 5000 } as never;
  const slice = (r: RoomState) => (r.shared as Record<string, any>)[c.key];

  it('lets the host close it when players who left fill the room', () => {
    const r = roomLanding(c, MAX_SHARED_SIZE + 1);
    expect(JSON.stringify(slice(r)).length).toBe(MAX_SHARED_SIZE);
    expect(rejectRoomEvent(r, close, 'host', settings)).toBeNull();
    const after = applyRoomEvent(r, close, 'host', settings);
    expect(slice(after).open).toBe(false);
    expect(c.held(slice(after))).toEqual([c.own]);
    expect(JSON.stringify(slice(after)).length).toBeLessThanOrEqual(MAX_SHARED_SIZE);
  });

  it('drops nothing when the close lands exactly on the limit', () => {
    const r = roomLanding(c, MAX_SHARED_SIZE);
    const after = applyRoomEvent(r, close, 'host', settings);
    expect(slice(after).open).toBe(false);
    expect(c.held(slice(after))).toEqual(c.held(slice(r)));
    expect(JSON.stringify(slice(after)).length).toBe(MAX_SHARED_SIZE);
  });
});
