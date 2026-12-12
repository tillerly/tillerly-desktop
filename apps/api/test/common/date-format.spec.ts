import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// `DateFormatUtils`: a moment as a sentence of the service says it, in UTC — its day and time to
// the minute, and its day.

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
});
