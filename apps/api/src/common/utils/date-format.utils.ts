import { Injectable } from '@nestjs/common';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../common.constants';

// A day in words as the dashboard writes it in English ("1 Jan 2020"), in UTC: the calendar day the
// sentence names, never moved by a zone.
const DAY_IN_WORDS = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

// How long ago a moment was, in English: "5 minutes ago", "1 hour ago", in the largest whole unit.
const AGO = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

// The units a time ago is said in, the largest first; under a minute, it is "just now".
const AGO_UNITS: readonly { ms: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { ms: DAY_MS, unit: 'day' },
  { ms: HOUR_MS, unit: 'hour' },
  { ms: MINUTE_MS, unit: 'minute' },
];

// How a moment is written in a sentence the service says — a prompt, a message, a refusal, a
// published page —, in UTC: never as the ISO string a view carries (which its mapper writes).
@Injectable()
export class DateFormatUtils {
  // "2026-10-05 08:42": its minute, the time zone said by the sentence (UTC).
  minuteOf(date: Date): string {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }

  // "2026-10-05": its day.
  dayOf(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  // "5 minutes ago", or "just now" under a minute: a moment a refusal names, in no time zone, so that
  // it never reads otherwise than the dashboard's own times, which are the person's zone's.
  agoOf(date: Date, now: Date): string {
    const elapsed = Math.max(0, now.getTime() - date.getTime());
    const unit = AGO_UNITS.find(({ ms }) => elapsed >= ms);
    return unit ? AGO.format(-Math.floor(elapsed / unit.ms), unit.unit) : 'just now';
  }

  // "5 Oct 2026": its day in words, as a sentence a person reads beside the dashboard's days says it
  // (a credential's expiry).
  dayInWordsOf(date: Date): string {
    return DAY_IN_WORDS.format(date);
  }
}
