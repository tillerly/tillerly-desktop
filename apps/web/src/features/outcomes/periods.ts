import type { PeriodBucket } from '@tillerly/contracts/common/common.types';
import { DAY_MS } from '@tillerly/contracts/common/common.constants';
import { MAX_DAY_POINTS } from '@tillerly/contracts/outcomes/outcomes.constants';
import type { GroupKey } from '@/lib/i18n/keys';

// The days Outcomes reads: calendar days of the viewer's time zone, written YYYY-MM-DD as the API
// takes them, and reckoned at UTC midnight so that no zone moves one to the day before.
//
// A period, its first and last days included.
export interface DayRange {
  from: string;
  to: string;
}

// The periods offered beside the calendar.
export type OutcomePreset = 'last7' | 'last30' | 'last90' | 'thisYear' | 'last12Months' | 'allTime';

export const OUTCOME_PRESETS: readonly OutcomePreset[] = [
  'last7',
  'last30',
  'last90',
  'thisYear',
  'last12Months',
  'allTime',
];

// What the page opens on when the URL names no period: the last 30 days, by day.
export const DEFAULT_PRESET: OutcomePreset = 'last30';

// Up to a month by day, up to six months by week, beyond by month.
const DAY_BUCKET_MAX_DAYS = 31;
const WEEK_BUCKET_MAX_DAYS = 183;

const dayOf = (name: string): Date => new Date(`${name}T00:00:00Z`);

const nameOf = (day: Date): string => day.toISOString().slice(0, 10);

export const plusDays = (name: string, days: number): string =>
  nameOf(new Date(dayOf(name).getTime() + days * DAY_MS));

// The viewer's time zone, sent as the API's tz.
export const viewerTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

// The calendar day an instant falls on in a time zone: en-CA writes it YYYY-MM-DD.
export const dayIn = (instant: Date, tz: string): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);

// A calendar day as the calendar takes it, a date at its local midnight, and back (react-day-picker
// works in the browser's time zone, the viewer's).
export const dateOfDay = (name: string): Date => {
  const [year, month, date] = name.split('-').map(Number);
  return new Date(year, month - 1, date);
};

const twoDigits = (value: number): string => String(value).padStart(2, '0');

export const dayOfDate = (date: Date): string =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

// The days picked on the calendar: its first alone is one day; none until one is picked.
export const rangeOfPicked = (picked: { from?: Date; to?: Date } | undefined): DayRange | null => {
  if (picked?.from === undefined) {
    return null;
  }
  const from = dayOfDate(picked.from);
  return { from, to: picked.to === undefined ? from : dayOfDate(picked.to) };
};

// How many days a period holds, both ends counted.
export const daysIn = ({ from, to }: DayRange): number =>
  Math.round((dayOf(to).getTime() - dayOf(from).getTime()) / DAY_MS) + 1;

// The day a year before, the next one: 12 months that end today.
const yearBefore = (today: string): string => {
  const day = dayOf(today);
  return nameOf(
    new Date(Date.UTC(day.getUTCFullYear() - 1, day.getUTCMonth(), day.getUTCDate() + 1)),
  );
};

// Each preset's days, ending today; All time begins on the organization's first day.
const PRESET_FROM: Record<OutcomePreset, (today: string, historyFrom: string) => string> = {
  last7: (today) => plusDays(today, -6),
  last30: (today) => plusDays(today, -29),
  last90: (today) => plusDays(today, -89),
  thisYear: (today) => `${today.slice(0, 4)}-01-01`,
  last12Months: (today) => yearBefore(today),
  allTime: (today, historyFrom) => (historyFrom < today ? historyFrom : today),
};

export const presetRange = (
  preset: OutcomePreset,
  today: string,
  historyFrom: string,
): DayRange => ({
  from: PRESET_FROM[preset](today, historyFrom),
  to: today,
});

// The preset a period is, else null: the period menu names it.
export const presetOf = (
  range: DayRange,
  today: string,
  historyFrom: string | null,
): OutcomePreset | null =>
  OUTCOME_PRESETS.find((preset) => {
    const days = presetRange(preset, today, historyFrom ?? today);
    return (
      (preset !== 'allTime' || historyFrom !== null) &&
      days.from === range.from &&
      days.to === range.to
    );
  }) ?? null;

// What a period with nothing offers (the brief): the longer ones among these, All time once its
// first day is known.
export const QUIET_PRESETS: readonly OutcomePreset[] = ['last90', 'last12Months', 'allTime'];

// The presets a quiet period offers: those that reach further back than the period shown — none once
// it begins on or before the first day of the history, which no longer period adds to; All time once
// that day is known.
export const quietPresetsOf = (
  shown: DayRange,
  today: string,
  historyFrom: string | null,
): readonly OutcomePreset[] =>
  QUIET_PRESETS.filter(
    (preset) =>
      (preset !== 'allTime' || historyFrom !== null) &&
      (historyFrom === null || historyFrom < shown.from) &&
      presetRange(preset, today, historyFrom ?? today).from < shown.from,
  );

// What a quiet period says: to try a longer one while one is offered, else only that nothing happened.
export const quietDescriptionOf = (
  presets: readonly OutcomePreset[],
): GroupKey<'outcomes', 'quiet'> => (presets.length > 0 ? 'quiet.description' : 'quiet.longest');

// Day is offered up to a year of points (the API's bound).
export const dayBucketAllowed = (range: DayRange): boolean => daysIn(range) <= MAX_DAY_POINTS;

// The granularity a period is read by when the URL names none.
export const bucketFor = (range: DayRange): PeriodBucket => {
  const days = daysIn(range);
  if (days <= DAY_BUCKET_MAX_DAYS) {
    return 'day';
  }
  return days <= WEEK_BUCKET_MAX_DAYS ? 'week' : 'month';
};
