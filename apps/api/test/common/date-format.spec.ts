import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// `DateFormatUtils`: a moment as a sentence of the service says it, in UTC — its day and time to
// the minute, its day, and its day in words —, or how long ago it was, in no time zone.

const dates = new DateFormatUtils();
const at = new Date('2026-10-05T08:42:31.123Z');

describe('DateFormatUtils: a moment as a sentence of the service says it, in UTC', () => {
  test('Given a moment, when its minute is asked, then it is its day and time to the minute', () => {
    expect(dates.minuteOf(at)).toBe('2026-10-05 08:42');
  });

  test('Given a moment, when its day is asked, then it is its day in UTC', () => {
    expect(dates.dayOf(at)).toBe('2026-10-05');
    expect(dates.dayOf(new Date('2026-10-05T23:59:59.999Z'))).toBe('2026-10-05');
  });

  test('Given the end of a day, when its day in words is asked, then it is that day in UTC, as the dashboard writes it', () => {
    expect(dates.dayInWordsOf(new Date('2020-01-01T23:59:59.999Z'))).toBe('1 Jan 2020');
    expect(dates.dayInWordsOf(at)).toBe('5 Oct 2026');
  });

  test.each([
    { before: '30 seconds', ms: 30_000, said: 'just now' },
    { before: '1 minute', ms: 60_000, said: '1 minute ago' },
    { before: '5 minutes and a half', ms: 330_000, said: '5 minutes ago' },
    { before: '1 hour', ms: 3_600_000, said: '1 hour ago' },
    { before: '2 days and 3 hours', ms: 183_600_000, said: '2 days ago' },
    { before: 'a moment after now', ms: -5_000, said: 'just now' },
  ])(
    'Given a moment $before before now, when how long ago is asked, then it is "$said"',
    ({ ms, said }) => {
      expect(dates.agoOf(new Date(at.getTime() - ms), at)).toBe(said);
    },
  );
});
