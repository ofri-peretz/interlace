/**
 * Question-board, note-board and spectrum models against hostile room state: forged entries,
 * non-string text, non-finite numbers, duplicate ids, prototype keys and absurd sizes.
 */
import { describe, expect, it } from 'vitest';

import { foldBoard, type BoardNote } from '../src/games/note-board-model.js';
import {
  applyBoardEvent,
  boardCounts,
  createBoard,
  rankQuestions,
  type BoardQuestion,
  type BoardState,
} from '../src/games/question-board-model.js';
import { binOf, cleanValues, spectrumShift, summarizeSpectrum } from '../src/games/spectrum-model.js';

const q = (over: Partial<BoardQuestion> & { id: string }): BoardQuestion => ({
  text: `text ${over.id}`,
  by: 'p',
  at: 1,
  status: 'live',
  votes: [],
  ...over,
});
const stateOf = (questions: unknown[], over: Partial<BoardState> = {}): BoardState => ({
  ...createBoard(),
  questions: questions as BoardQuestion[],
  ...over,
});

describe('question-board-model hostile input', () => {
  it('refuses a question whose text is not a string, without throwing', () => {
    const board = createBoard({ moderated: false });
    for (const text of [null, undefined, 5, {}, ['a'], true]) {
      const r = applyBoardEvent(board, { type: 'ask', id: 'x', text: text as never, by: 'a', at: 1 });
      expect(r).toEqual({ ok: false, reason: 'empty', state: board });
    }
  });

  it('ranks a forged or non-finite time after every real one, whatever the input order', () => {
    const real = [q({ id: 'a', at: 5 }), q({ id: 'b', at: 9 })];
    const forged = [q({ id: 'n', at: Number.NaN }), q({ id: 'i', at: Number.POSITIVE_INFINITY })];
    for (const list of [[...forged, ...real], [...real, ...forged], [forged[1], real[1], forged[0], real[0]]]) {
      const ids = rankQuestions(stateOf(list as BoardQuestion[])).map((x) => x.id);
      expect(ids.slice(0, 2)).toEqual(['a', 'b']);
      expect([...ids.slice(2)].sort()).toEqual(['i', 'n']);
    }
  });

  it('counts no votes for a forged votes field and skips entries that are not questions', () => {
    const state = stateOf([null, 7, 'x', q({ id: 'a', votes: undefined as never }), q({ id: 'b', votes: 'abc' as never })]);
    const ranked = rankQuestions(state, { viewer: 'a' });
    expect(ranked.map((x) => [x.id, x.count, x.voted])).toEqual([
      ['a', 0, false],
      ['b', 0, false],
    ]);
  });

  it('still moves a real question when the slice holds entries that are not questions', () => {
    const state = stateOf([null, 3, q({ id: 'a' })]);
    const r = applyBoardEvent(state, { type: 'vote', id: 'a', by: 'z' });
    expect(r.ok).toBe(true);
    expect(r.state.questions[2]?.votes).toEqual(['z']);
    expect(applyBoardEvent(state, { type: 'vote', id: 'gone', by: 'z' })).toMatchObject({ ok: false, reason: 'unknown' });
  });

  it('takes a vote on a question whose votes list was forged away, and refuses to take one back', () => {
    const state = stateOf([q({ id: 'f', votes: undefined as never })]);
    const voted = applyBoardEvent(state, { type: 'vote', id: 'f', by: 'z' });
    expect(voted.ok && voted.state.questions[0]?.votes).toEqual(['z']);
    expect(applyBoardEvent(state, { type: 'unvote', id: 'f', by: 'z' })).toMatchObject({ ok: false, reason: 'not-voted' });
  });

  it('does not mark a question voted for a viewer nobody named, whatever a forged votes list holds', () => {
    const state = stateOf([q({ id: 'a', votes: [undefined as never, 'x'] })]);
    expect(rankQuestions(state)[0]).toMatchObject({ voted: false, mine: false, count: 2 });
    expect(rankQuestions(state, { viewer: 'x' })[0]).toMatchObject({ voted: true });
  });

  it('takes back only the vote that was asked for', () => {
    const state = stateOf([q({ id: 'a', votes: ['x', 'y', 'z'] })]);
    const r = applyBoardEvent(state, { type: 'unvote', id: 'a', by: 'y' });
    expect(r.ok && r.state.questions[0]?.votes).toEqual(['x', 'z']);
  });

  it('ranks equal votes oldest first, and keeps the order of equal ages, whatever the input order', () => {
    const old = q({ id: 'old', at: 2 });
    const young = q({ id: 'young', at: 7 });
    for (const list of [[old, young], [young, old]]) {
      expect(rankQuestions(stateOf(list)).map((x) => x.id)).toEqual(['old', 'young']);
    }
    const twinA = q({ id: 'ta', at: 4 });
    const twinB = q({ id: 'tb', at: 4 });
    expect(rankQuestions(stateOf([twinA, twinB])).map((x) => x.id)).toEqual(['ta', 'tb']);
    expect(rankQuestions(stateOf([twinB, twinA])).map((x) => x.id)).toEqual(['tb', 'ta']);
  });

  it('keeps each question of a duplicated id as it was when one of them changes', () => {
    const state = stateOf([q({ id: 'd', text: 'first' }), q({ id: 'd', text: 'second' })]);
    const voted = applyBoardEvent(state, { type: 'vote', id: 'd', by: 'z' });
    expect(voted.state.questions.map((x) => [x.text, x.votes])).toEqual([
      ['first', ['z']],
      ['second', []],
    ]);
    const answered = applyBoardEvent(state, { type: 'answer', id: 'd' });
    expect(answered.state.questions.map((x) => [x.text, x.status])).toEqual([
      ['first', 'answered'],
      ['second', 'live'],
    ]);
  });

  it('counts only the four statuses, whatever a forged question says', () => {
    const state = stateOf([
      q({ id: 'a' }),
      q({ id: 'b', status: 'toString' as never }),
      q({ id: 'c', status: '__proto__' as never }),
      q({ id: 'd', status: undefined as never }),
      null,
    ]);
    expect(boardCounts(state)).toEqual({ review: 0, live: 1, answered: 0, dismissed: 0 });
  });
});

describe('note-board-model hostile input', () => {
  const note = (over: Partial<BoardNote> & { id: string }): BoardNote => ({ column: 'a', text: 't', at: 1, ...over });
  const ids = (cols: ReturnType<typeof foldBoard>) => cols.map((c) => c.notes.map((n) => n.id));

  it('gives empty columns when notes or moves are not arrays', () => {
    for (const bad of [undefined, null, 'abc', 5, {}]) {
      expect(foldBoard(['a', 'b'], bad as never, bad as never)).toEqual([
        { id: 'a', notes: [] },
        { id: 'b', notes: [] },
      ]);
    }
  });

  it('drops a note whose text is not a string or whose id is missing, and keeps the rest', () => {
    const bad = [
      note({ id: 'n1', text: 5 as never }),
      note({ id: 'n2', text: null as never }),
      note({ id: 'n3', text: { a: 1 } as never }),
      note({ id: undefined as never }),
      note({ id: 7 as never }),
    ];
    expect(ids(foldBoard(['a'], [...bad, note({ id: 'ok' })]))).toEqual([['ok']]);
  });

  it('keeps two notes that have no id from merging into one', () => {
    const cols = foldBoard(['a'], [note({ id: undefined as never, text: 'x' }), note({ id: undefined as never, text: 'y', at: 2 })]);
    expect(cols[0]?.notes).toEqual([]);
  });
});

describe('spectrum-model hostile input', () => {
  const empty = { count: 0, peak: 0, mean: null, median: null, middle: null };

  it('summarises nothing when the values are not an array', () => {
    for (const bad of [undefined, null, 'abc', 5, {}]) {
      expect(summarizeSpectrum(bad as never)).toMatchObject({ ...empty, bins: Array.from({ length: 10 }, () => 0) });
      expect(cleanValues(bad as never)).toEqual([]);
    }
  });

  it('falls back to ten bins for a bin count that is not a finite number', () => {
    for (const bins of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '7' as never, null as never]) {
      const s = summarizeSpectrum([10, 90], { bins });
      expect(s.bins).toHaveLength(10);
      expect(s.peak).toBe(1);
      expect(binOf(95, { bins })).toBe(9);
    }
  });

  it('caps an absurd bin count instead of crashing or allocating it', () => {
    for (const bins of [200_000, 1e9]) {
      const s = summarizeSpectrum([0, 100], { bins });
      expect(s.bins).toHaveLength(1000);
      expect(s.peak).toBe(1);
      expect(binOf(100, { bins })).toBe(999);
    }
    expect(summarizeSpectrum([1], { bins: 2.7 }).bins).toHaveLength(2);
    expect(binOf(99, { bins: 2.7 })).toBe(1);
  });

  it('uses the 0 to 100 line when min or max is not a finite number', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, undefined, '5' as never]) {
      const s = summarizeSpectrum([25, 75, 250, -40], { min: bad, max: bad });
      expect(s).toMatchObject({ count: 4, mean: 50, median: 50, middle: [18.75, 81.25] });
      expect(s.bins[0]).toBe(1);
      expect(s.bins[9]).toBe(1);
      expect(binOf(-5, { min: bad, max: bad })).toBe(0);
      expect(binOf(500, { min: bad, max: bad })).toBe(9);
    }
    expect(summarizeSpectrum([50], { min: Number.NaN, max: 10 }).median).toBe(10);
    expect(summarizeSpectrum([-50], { min: 20, max: Number.NaN }).median).toBe(20);
  });

  it('puts a value that is not a number in no bin', () => {
    for (const v of [Number.NaN, undefined, null, '5', {}]) expect(binOf(v as never)).toBe(-1);
    expect(binOf(Number.POSITIVE_INFINITY)).toBe(9);
    expect(binOf(Number.NEGATIVE_INFINITY)).toBe(0);
  });

  it('measures no shift when a round is forged away', () => {
    expect(spectrumShift(undefined as never, [10])).toBeNull();
    expect(spectrumShift([10], null as never)).toBeNull();
    expect(spectrumShift([Number.NaN, 'x' as never], [10])).toBeNull();
  });
});
