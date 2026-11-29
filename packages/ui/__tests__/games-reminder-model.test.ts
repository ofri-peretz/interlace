/**
 * The daily reminder file, checked line by line the way a calendar reads it: every property the
 * calendar needs, the fold at 75 octets, the clock times it accepts, and the errors it throws.
 */
import { describe, expect, it } from 'vitest';

import { escapeIcsText, foldIcsLine, isReminderTime, reminderIcs } from '../src/games/reminder-model.js';

const now = new Date(Date.UTC(2026, 10, 26, 8, 5, 9));
const base = { title: 'Play', time: '18:30', start: '2026-11-26', uid: 'uid-1', now } as const;
const lines = (ics: string) => ics.split('\r\n');

describe('reminderIcs file', () => {
  it('is exactly the calendar a client expects, in order, with CRLF line ends', () => {
    const ics = reminderIcs({ ...base, description: 'One round', url: 'https://example.com/play' });
    expect(lines(ics)).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Interlace//Reminder//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:uid-1',
      'DTSTAMP:20261126T080509Z',
      'DTSTART:20261126T183000',
      'DTEND:20261126T184000',
      'RRULE:FREQ=DAILY',
      'SUMMARY:Play',
      'DESCRIPTION:One round',
      'URL:https://example.com/play',
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Play',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });

  it('leaves out the description and the url when none is given, and names the app when asked', () => {
    const ics = reminderIcs({ ...base, prodId: '-//Mine//Cal//EN' });
    expect(ics).not.toContain('URL:');
    expect(lines(ics).filter((l) => l.startsWith('DESCRIPTION:'))).toEqual(['DESCRIPTION:Play']);
    expect(ics).toContain('PRODID:-//Mine//Cal//EN\r\n');
    expect(ics).not.toContain('Interlace');
  });

  it('keeps an empty url or description out', () => {
    const ics = reminderIcs({ ...base, url: '', description: '' });
    expect(ics).not.toContain('URL');
    expect(lines(ics).filter((l) => l.startsWith('DESCRIPTION:'))).toHaveLength(1);
  });

  it('lasts ten minutes by default and clamps the length to 1..120', () => {
    const end = (minutes?: number) =>
      /DTEND:\d{8}T(\d{6})/.exec(reminderIcs({ ...base, time: '09:00', minutes }))?.[1];
    expect(end()).toBe('091000');
    expect(end(45.9)).toBe('094500');
    expect(end(0)).toBe('090100');
    expect(end(-5)).toBe('090100');
    expect(end(1)).toBe('090100');
    expect(end(120)).toBe('110000');
    expect(end(121)).toBe('110000');
    expect(end(5000)).toBe('110000');
  });

  it('rolls minutes into hours, and ends at 23:59 when it would pass midnight', () => {
    const end = (time: string, minutes: number) =>
      /DTEND:\d{8}T(\d{6})/.exec(reminderIcs({ ...base, time, minutes }))?.[1];
    expect(end('10:50', 20)).toBe('111000');
    expect(end('10:59', 1)).toBe('110000');
    expect(end('22:30', 90)).toBe('235900');
    expect(end('23:00', 60)).toBe('235900'); // ends exactly at midnight: still 23:59
    expect(end('22:59', 60)).toBe('235900');
    expect(end('22:00', 119)).toBe('235900');
    expect(end('21:59', 60)).toBe('225900');
    expect(end('23:58', 1)).toBe('235900');
    expect(end('00:00', 1)).toBe('000100');
  });

  it('stamps the time the file was made in UTC, padded', () => {
    const ics = reminderIcs({ ...base, now: new Date(Date.UTC(2027, 0, 2, 3, 4, 5)) });
    expect(ics).toContain('DTSTAMP:20270102T030405Z\r\n');
  });

  it('stamps now when no time is given', () => {
    expect(reminderIcs({ ...base, now: undefined })).toMatch(/DTSTAMP:\d{8}T\d{6}Z\r\n/);
  });

  it('escapes the title in the summary and in the alert', () => {
    const ics = reminderIcs({ ...base, title: 'A, B; C\\D' });
    expect(ics).toContain('SUMMARY:A\\, B\\; C\\\\D\r\n');
    expect(ics).toContain('DESCRIPTION:A\\, B\\; C\\\\D\r\n');
  });

  it('refuses a bad time or start day, and says which and what it got', () => {
    expect(() => reminderIcs({ ...base, time: '7:00' })).toThrow('reminderIcs: time must be "HH:MM", got "7:00"');
    expect(() => reminderIcs({ ...base, start: '26/11' })).toThrow(
      'reminderIcs: start must be a day key, got "26/11"',
    );
    expect(() => reminderIcs({ ...base, start: '2026-13-40' })).toThrow(RangeError);
  });
});

describe('isReminderTime', () => {
  it('accepts a 24-hour HH:MM and nothing around it', () => {
    for (const ok of ['00:00', '09:05', '19:59', '23:59']) expect(isReminderTime(ok)).toBe(true);
    for (const bad of ['24:00', '12:60', '9:00', '12:5', ' 12:00', '12:00 ', 'x12:00', '12:00x', '12:00:00', '']) {
      expect(isReminderTime(bad)).toBe(false);
    }
  });

  it('is anchored: a valid time inside other text is not a time', () => {
    expect(isReminderTime('at 10:30')).toBe(false);
    expect(isReminderTime('10:30pm')).toBe(false);
    expect(() => reminderIcs({ ...base, time: '10:30pm' })).toThrow(RangeError);
    expect(() => reminderIcs({ ...base, time: 'at 10:30' })).toThrow(RangeError);
  });
});

describe('foldIcsLine', () => {
  it('leaves a line of 75 octets alone and folds a longer one', () => {
    const exactly = 'a'.repeat(75);
    expect(foldIcsLine(exactly)).toBe(exactly);
    expect(foldIcsLine('a'.repeat(76))).toBe(`${'a'.repeat(75)}\r\n a`);
  });

  it('puts 74 characters after the leading space on each continuation line', () => {
    const folded = foldIcsLine('b'.repeat(75 + 74 + 74 + 1)).split('\r\n');
    expect(folded.map((l) => l.length)).toEqual([75, 75, 75, 2]);
    expect(folded.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(folded[3]).toBe(' b');
    expect(foldIcsLine('b'.repeat(75 + 74))).toBe(`${'b'.repeat(75)}\r\n ${'b'.repeat(74)}`);
  });

  it('counts octets, not characters, and never splits a character', () => {
    const line = 'é'.repeat(40); // 2 octets each: 80
    const folded = foldIcsLine(line).split('\r\n');
    expect(folded[0]).toBe('é'.repeat(37)); // 74 octets, the 38th would make 76
    expect(folded[1]).toBe(` ${'é'.repeat(3)}`);
    expect(folded.join('').replace(/ /g, '')).toBe(line);
    const emoji = foldIcsLine('😀'.repeat(20)).split('\r\n'); // 4 octets each
    expect(emoji[0]).toBe('😀'.repeat(18)); // 72; a 19th would be 76
    expect(emoji[1]).toBe(` ${'😀'.repeat(2)}`);
  });

  it('keeps the first part when it folds, including an empty line', () => {
    expect(foldIcsLine('')).toBe('');
    expect(foldIcsLine('short')).toBe('short');
  });
});

describe('escapeIcsText', () => {
  it('escapes backslash first, then semicolon, comma and newlines', () => {
    expect(escapeIcsText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf');
  });
});
