import { Injectable } from '@nestjs/common';
import { DAY_MS } from '../../common/common.constants';
import type { PeriodBucket } from '../../common/common.types';
import type { OutcomeDays, OutcomeSpan } from '../outcomes.interface';
import type { OutcomesQuery } from '../outcomes.types';

// The calendar days Outcomes reads: the period asked, the previous one of the same
// length just before it, and the first day of each bucket of each. Calendar days carry no time zone:
// they are reckoned at UTC midnight, and only PostgreSQL places an instant in a day of the viewer's
// time zone.
@Injectable()
export class OutcomeDaysUtils {
  private readonly next: Record<PeriodBucket, (day: Date) => Date> = {
    day: (day) => this.plusDays(day, 1),
    week: (day) => this.plusDays(day, 7),
    month: (day) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1)),
  };

  private readonly startOf: Record<PeriodBucket, (day: Date) => Date> = {
    day: (day) => day,
    // A week begins on its Monday, as PostgreSQL's date_trunc('week') has it.
    week: (day) => this.plusDays(day, -((day.getUTCDay() + 6) % 7)),
    month: (day) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1)),
  };

  daysOf({ from, to, bucket, tz }: OutcomesQuery): OutcomeDays {
    const first = this.dayOf(from);
    const last = this.dayOf(to);
    const length = Math.round((last.getTime() - first.getTime()) / DAY_MS) + 1;
    const previousFirst = this.plusDays(first, -length);
    const previousLast = this.plusDays(first, -1);
    return {
      window: {
        previousFrom: this.nameOf(previousFirst),
        currentFrom: from,
        to: this.nameOf(this.plusDays(last, 1)),
        tz,
        bucket,
      },
      current: this.spanOf(first, last, bucket),
      previous: this.spanOf(previousFirst, previousLast, bucket),
    };
  }

  // The calendar day an instant falls on in a time zone: en-CA writes it as YYYY-MM-DD.
  dayIn(instant: string, tz: string): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(instant));
  }

  // A period's first and last days, and the first day of every bucket that holds one of its days.
  private spanOf(first: Date, last: Date, bucket: PeriodBucket): OutcomeSpan {
    const starts: string[] = [];
    for (let start = this.startOf[bucket](first); start <= last; start = this.next[bucket](start)) {
      starts.push(this.nameOf(start));
    }
    return { from: this.nameOf(first), to: this.nameOf(last), starts };
  }

  private dayOf(name: string): Date {
    return new Date(`${name}T00:00:00Z`);
  }

  private nameOf(day: Date): string {
    return day.toISOString().slice(0, 10);
  }

  private plusDays(day: Date, days: number): Date {
    return new Date(day.getTime() + days * DAY_MS);
  }
}
