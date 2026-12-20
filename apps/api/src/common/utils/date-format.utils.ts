import { Injectable } from '@nestjs/common';

// A day in words as the dashboard writes it in English ("1 Jan 2020"), in UTC: the calendar day the
// sentence names, never moved by a zone.
const DAY_IN_WORDS = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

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

  // "5 Oct 2026": its day in words, as a sentence a person reads beside the dashboard's days says it
  // (a credential's expiry).
  dayInWordsOf(date: Date): string {
    return DAY_IN_WORDS.format(date);
  }
}
