/**
 * Typed answer model against hostile or malformed input from a phone or a host config:
 * non-string answers, a null rules object, huge strings and lists, `__proto__` as an answer.
 */
import { describe, expect, it } from 'vitest';
import {
  allowedEdits, editDistance, groupTyped, matchAnswer, normalizeAnswer, scoreTyped,
} from '../src/games/typed-answer-model.js';

const any = (v: unknown) => v as never;

describe('typed-answer-model hostile input', () => {
  it('folds a value that is not a string to nothing instead of throwing', () => {
    for (const v of [42, null, undefined, {}, [], NaN, Infinity, true]) {
      expect(normalizeAnswer(any(v))).toBe('');
      expect(matchAnswer(any(v), ['abc']).outcome).toBe('empty');
    }
  });

  it('skips accepted answers that are not strings, and a list that is not a list', () => {
    expect(matchAnswer('abc', any([1, null, {}, 'abc'])).outcome).toBe('exact');
    expect(matchAnswer('abc', any([1, null, {}])).outcome).toBe('wrong');
    for (const v of [null, undefined, 'abc', 5, {}]) expect(matchAnswer('abc', any(v)).outcome).toBe('wrong');
  });

  it('ignores an ignore list or rules object that is not usable', () => {
    expect(matchAnswer('abc', ['abc'], any({ ignore: null })).outcome).toBe('exact');
    expect(matchAnswer('abc', ['abc'], any({ ignore: [1, null, 'zzz'] })).outcome).toBe('exact');
    expect(matchAnswer('abc', ['abc'], any(null)).outcome).toBe('exact');
    expect(matchAnswer('the abc', ['abc'], { ignore: ['the'] }).outcome).toBe('exact');
  });

  it('cuts a huge answer to 500 characters before comparing', () => {
    expect(normalizeAnswer('a'.repeat(100000)).length).toBe(500);
    // ponytail: no wall clock; a difference past character 500 only vanishes if both sides were cut first.
    const long = 'a'.repeat(20000);
    expect(matchAnswer(long, [long.slice(0, -1) + 'b'])).toMatchObject({ outcome: 'exact', distance: 0 });
    expect(groupTyped([long, long], [long])).toEqual([{ text: long, count: 2, correct: true }]);
  });

  it('looks at no more than 100 accepted answers', () => {
    const accepted = [...Array.from({ length: 100 }, (_, i) => `w${i}`), 'target'];
    expect(matchAnswer('target', accepted).outcome).toBe('wrong');
    expect(matchAnswer('w99', accepted).outcome).toBe('exact');
  });

  it('counts at most 10000 answers when grouping', () => {
    const texts = Array.from({ length: 10005 }, () => 'x');
    expect(groupTyped(texts, ['y'])[0]?.count).toBe(10000);
  });

  it('groups a list that is not a list as empty and skips non-string entries', () => {
    for (const v of [null, undefined, 'abc', 5, {}]) expect(groupTyped(any(v), ['x'])).toEqual([]);
    expect(groupTyped(any([1, null, 'x', {}]), ['x'])).toEqual([{ text: 'x', count: 1, correct: true }]);
  });

  it('scores a non-string answer as no answer and reports no text', () => {
    const r = scoreTyped({ text: any(5) }, ['5']);
    expect(r.match.outcome).toBe('empty');
    expect(r.text).toBeNull();
  });

  it('groups __proto__ and constructor as ordinary answers', () => {
    const g = groupTyped(['__proto__', 'constructor', '__proto__', 'toString'], ['x']);
    expect(g.map((r) => [r.text, r.count])).toEqual([['__proto__', 2], ['constructor', 1], ['toString', 1]]);
    expect(matchAnswer('__proto__', ['__proto__']).outcome).toBe('exact');
  });

  it('keeps a bad clock finite', () => {
    const r = scoreTyped({ text: 'x', elapsedMs: NaN, limitMs: Infinity }, ['x']);
    expect(Number.isFinite(r.points)).toBe(true);
    expect(r.match.outcome).toBe('exact');
  });

  it('stays safe on a max that is not a number, and on a folded string that is not a string', () => {
    expect(editDistance('abc', 'abd', NaN)).toBe(1);
    expect(allowedEdits(any(null))).toBe(0);
  });
});
