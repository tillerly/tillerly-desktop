import { describe, expect, test } from 'vitest';
import {
  calendarDay,
  count,
  date,
  dateTime,
  day,
  dollar,
  duration,
  either,
  initials,
  list,
  percent,
  relative,
  stepNumberOf,
} from './format';

// The formats of the interface's package in English: dollars, durations, moments from now, instants
// and calendar days (never the day before), counts, shares, lists, step numbers and initials.

// English formats as in Britain; the zone is pinned by the test setup (Europe/Rome).
const NOW = Date.parse('2026-10-02T09:00:00.000Z');
const HOUR_MS = 3_600_000;

describe('the formats of the dashboard', () => {
  test('Given amounts, when they are shown, then in dollars with their symbol, and a missing one is a dash', () => {
    expect(dollar(1.84)).toBe('$1.84');
    expect(dollar(0.37)).toBe('$0.37');
    expect(dollar(null)).toBe('—');
  });

  test('Given durations, when they are shown, then seconds under a minute, minutes and seconds under an hour, then hours and minutes', () => {
    expect(duration(45_000)).toBe('45s');
    expect(duration(723_000)).toBe('12m 3s');
    expect(duration(3_900_000)).toBe('1h 5m');
    expect(duration(undefined)).toBe('—');
  });

  test('Given moments, when they are said from now, then in days, hours or minutes, and under a minute in words', () => {
    expect(relative(new Date(NOW - 3 * HOUR_MS).toISOString(), NOW)).toBe('3 hours ago');
    expect(relative(new Date(NOW - 24 * HOUR_MS).toISOString(), NOW)).toBe('yesterday');
    expect(relative(new Date(NOW + 48 * HOUR_MS).toISOString(), NOW)).toBe('in 2 days');
    expect(relative(new Date(NOW - 20_000).toISOString(), NOW)).toBe('just now');
    expect(relative(new Date(NOW + 20_000).toISOString(), NOW)).toBe('in a moment');
  });

  test('Given an instant and a calendar day, when they are shown, then the instant in the local zone, the day as the API wrote it', () => {
    expect(dateTime('2026-10-01T17:27:00.000Z')).toBe('01 Oct, 19:27');
    // Its day unpadded, as a calendar day's full style writes it: one screen writes a day one way.
    expect(date('2026-10-31T23:30:00.000Z')).toBe('1 Nov 2026');
    expect(date('2026-10-31T23:30:00.000Z')).toBe(calendarDay('2026-11-01', 'full'));
    expect(date(null)).toBe('—');
    expect(day('2026-10-01T23:30:00.000Z')).toBe('2026-10-01');
    expect(day(null)).toBe('—');
  });

  test('Given a whole number, when it is shown, then with the separators of the locale', () => {
    expect(count(20_000)).toBe('20,000');
  });
});

describe('calendarDay and percent', () => {
  test('Given a calendar day, when it is written in Rome, then it stays that day in each style, never the day before', () => {
    expect(calendarDay('2026-11-01', 'dayMonth')).toBe('1 Nov');
    expect(calendarDay('2026-11-01', 'monthYear')).toBe('Nov 2026');
    expect(calendarDay('2026-11-01', 'full')).toBe('1 Nov 2026');
  });

  test('Given a share, when it is written, then in whole percent', () => {
    expect(percent(0.084)).toBe('8%');
    expect(percent(1.5)).toBe('150%');
  });
});

describe('list', () => {
  test('Given names, when said in a sentence, then they are joined in the language of the page', () => {
    expect(list(['a'], 'en')).toBe('a');
    expect(list(['a', 'b', 'c'], 'en')).toBe('a, b, and c');
  });

  test('Given names of which any one will do, when said in a sentence, then they are joined by "or"', () => {
    expect(either(['a'], 'en')).toBe('a');
    expect(either(['a', 'b'], 'en')).toBe('a or b');
    expect(either(['a', 'b', 'c'], 'en')).toBe('a, b, or c');
  });
});

describe('stepNumberOf', () => {
  test('Given steps in their order, when each is numbered, then from 01, in two figures', () => {
    expect([stepNumberOf(0), stepNumberOf(2), stepNumberOf(11)]).toEqual(['01', '03', '12']);
  });
});

describe('initials', () => {
  test('Given a name, when an avatar shows it, then the first letters of its first and last words, in capitals', () => {
    expect(initials('Ada King')).toBe('AK');
    expect(initials('ada lovelace king')).toBe('AK');
    expect(initials('  Grace ')).toBe('G');
    expect(initials('')).toBe('');
  });
});
