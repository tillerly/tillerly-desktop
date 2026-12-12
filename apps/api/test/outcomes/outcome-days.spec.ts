import { describe, expect, test } from 'vitest';
import type { OutcomesQuery } from '../../src/outcomes/outcomes.types';
import { OutcomeDaysUtils } from '../../src/outcomes/utils/outcome-days.utils';

// OutcomeDaysUtils, the days Outcomes reads (D149): a week and its previous one, one day alone,
// weeks from their Mondays, months across a year end and a leap February; an instant's day in Rome
// and in UTC (`dayIn`).

const days = new OutcomeDaysUtils();

const query = (from: string, to: string, bucket: OutcomesQuery['bucket']): OutcomesQuery => ({
  scope: 'member',
  from,
  to,
  bucket,
  tz: 'Europe/Rome',
});

describe('The days Outcomes reads', () => {
  test('Given a period of a week, when its days are read, then the previous period is the week before, and the window runs from its first day to the day after the last', () => {
    const read = days.daysOf(query('2026-11-16', '2026-11-22', 'day'));

    expect(read.window).toEqual({
      previousFrom: '2026-11-09',
      currentFrom: '2026-11-16',
      to: '2026-11-23',
      tz: 'Europe/Rome',
      bucket: 'day',
    });
    expect(read.current.starts).toHaveLength(7);
    expect(read.previous).toMatchObject({ from: '2026-11-09', to: '2026-11-15' });
  });

  test('Given one day, when its days are read, then it is its own only point and the day before is its previous period', () => {
    const read = days.daysOf(query('2026-03-12', '2026-03-12', 'day'));

    expect(read.current).toEqual({ from: '2026-03-12', to: '2026-03-12', starts: ['2026-03-12'] });
    expect(read.previous).toEqual({ from: '2026-03-11', to: '2026-03-11', starts: ['2026-03-11'] });
  });

  test('Given a period from a Wednesday by week, when its buckets are read, then each starts on a Monday, the first before the period', () => {
    expect(days.daysOf(query('2026-11-18', '2026-12-01', 'week')).current.starts).toEqual([
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
  });

  test('Given a period across a year end by month, when its buckets are read, then each starts on its first day; a leap February is counted whole', () => {
    expect(days.daysOf(query('2027-11-15', '2028-03-01', 'month')).current.starts).toEqual([
      '2027-11-01',
      '2027-12-01',
      '2028-01-01',
      '2028-02-01',
      '2028-03-01',
    ]);
    expect(days.daysOf(query('2028-02-01', '2028-02-29', 'day')).previous).toMatchObject({
      from: '2028-01-03',
      to: '2028-01-31',
    });
  });

  test('Given an instant at 23:30 UTC, when its day is read in Rome and in UTC, then each is its own calendar day (All time)', () => {
    expect(days.dayIn('2026-03-11T23:30:00.000Z', 'Europe/Rome')).toBe('2026-03-12');
    expect(days.dayIn('2026-03-11T23:30:00.000Z', 'UTC')).toBe('2026-03-11');
  });
});
