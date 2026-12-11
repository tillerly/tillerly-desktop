import { Injectable } from '@nestjs/common';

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
}
