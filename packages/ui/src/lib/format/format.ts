import i18n from 'i18next';
import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from './units';

// The locale each language formats with. English formats as in Britain: day before month, 24 hours.
const FORMAT_LOCALE: Record<string, string> = { en: 'en-GB' };

const localeOf = (language: string): string => FORMAT_LOCALE[language] ?? language;

const currentLocale = (): string => localeOf(i18n.language);

const none = (): string => i18n.t('ui:none');

const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;

const RELATIVE_UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', DAY_MS],
  ['hour', HOUR_MS],
  ['minute', MINUTE_MS],
];

// How a value reads on screen, in the language of the page: a cost, a duration, a moment from now,
// an instant, a calendar day, a share, a count, a list of names, a step's number and initials.
//
// A cost, in the dollars the harness reports (D112): $1.23.
export const dollar = (amount: number | null | undefined, locale = currentLocale()): string =>
  amount === null || amount === undefined
    ? none()
    : new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'USD',
        currencyDisplay: 'narrowSymbol',
      }).format(amount);

// 45s, 12m 3s, 1h 5m: seconds under a minute, minutes and seconds under an hour, then hours and minutes.
export const duration = (ms: number | null | undefined, locale = currentLocale()): string => {
  if (ms === null || ms === undefined) {
    return none();
  }
  const seconds = Math.round(ms / SECOND_MS);
  const format = new Intl.DurationFormat(locale, {
    style: 'narrow',
    minutesDisplay: 'always',
    secondsDisplay: 'always',
  });
  if (seconds < MINUTE_S) {
    return new Intl.DurationFormat(locale, { style: 'narrow', secondsDisplay: 'always' }).format({
      seconds,
    });
  }
  if (seconds < HOUR_S) {
    return format.format({ minutes: Math.floor(seconds / MINUTE_S), seconds: seconds % MINUTE_S });
  }
  return new Intl.DurationFormat(locale, { style: 'narrow', minutesDisplay: 'always' }).format({
    hours: Math.floor(seconds / HOUR_S),
    minutes: Math.floor(seconds / MINUTE_S) % MINUTE_S,
  });
};

// "3 hours ago", "in 2 days"; under a minute, "just now" or "in a moment".
export const relative = (
  iso: string | null | undefined,
  now = Date.now(),
  locale = currentLocale(),
): string => {
  if (!iso) {
    return none();
  }
  const difference = new Date(iso).getTime() - now;
  const unit = RELATIVE_UNITS.find(([, ms]) => Math.abs(difference) >= ms);
  if (!unit) {
    return i18n.t(difference > 0 ? 'ui:time.inAMoment' : 'ui:time.justNow');
  }
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
    Math.round(difference / unit[1]),
    unit[0],
  );
};

// 01 Oct, 19:27: the moment of an event, in the person's time zone.
export const dateTime = (iso: string | null | undefined, locale = currentLocale()): string =>
  iso
    ? new Date(iso).toLocaleString(locale, {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : none();

// 1 Oct 2026: the day of an instant — when an organization was created, when a credential was
// refused —, in the person's time zone; written as a calendar day is (`calendarDay`, 'full'), so that
// one screen writes a day one way.
export const date = (iso: string | null | undefined, locale = currentLocale()): string =>
  iso
    ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
    : none();

// The calendar day of an ISO date, as the API wrote it: a day is not an instant.
export const day = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10) : none());

// How a calendar day is written: 17 Nov on an axis of days or weeks, Nov 2026 on one of months, 17 Nov
// 2026 in a sentence.
export type CalendarDayStyle = 'dayMonth' | 'monthYear' | 'full';

const CALENDAR_DAY_OPTIONS: Record<CalendarDayStyle, Intl.DateTimeFormatOptions> = {
  dayMonth: { day: 'numeric', month: 'short' },
  monthYear: { month: 'short', year: 'numeric' },
  full: { day: 'numeric', month: 'short', year: 'numeric' },
};

// A calendar day the API wrote (YYYY-MM-DD), which carries no time zone: read at UTC midnight and
// written in UTC, so that no zone moves it to the day before.
export const calendarDay = (
  day: string,
  style: CalendarDayStyle,
  locale = currentLocale(),
): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, {
    timeZone: 'UTC',
    day: CALENDAR_DAY_OPTIONS[style].day,
    month: CALENDAR_DAY_OPTIONS[style].month,
    year: CALENDAR_DAY_OPTIONS[style].year,
  });

// A share, in whole percent: 0.084 → 8%.
export const percent = (ratio: number, locale = currentLocale()): string =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(ratio);

// A whole number in the current locale: 1,234.
export const count = (value: number, locale = currentLocale()): string =>
  new Intl.NumberFormat(locale).format(value);

// "01", "02"…: the number of a step or a question, as the design writes it.
export const stepNumberOf = (index: number): string => String(index + 1).padStart(2, '0');

// Names in a sentence, in the current language: "a, b and c".
export const list = (values: readonly string[], locale = currentLocale()): string =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(values);

// Names of which any one will do, in the current language: "a, b or c".
export const either = (values: readonly string[], locale = currentLocale()): string =>
  new Intl.ListFormat(locale, { style: 'long', type: 'disjunction' }).format(values);

// Names in a row, with no conjunction, for a list a sentence goes on after: "a, b, c".
export const unitList = (values: readonly string[], locale = currentLocale()): string =>
  new Intl.ListFormat(locale, { style: 'short', type: 'unit' }).format(values);

// The initials of a person's name, for an avatar: the first letter of its first and last words, in
// capitals ("Ada King" → "AK", "ada" → "A").
export const initials = (name: string): string => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  const firstAndLast = words.slice(0, 1).concat(words.slice(1).slice(-1));
  return firstAndLast.map((word) => word.charAt(0).toLocaleUpperCase()).join('');
};
