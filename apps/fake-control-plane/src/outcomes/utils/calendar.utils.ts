import { DAY_MS } from '@tillerly/contracts/common/common.constants';
import type { PeriodBucket } from '@tillerly/contracts/common/common.types';

// Calendar days as the contracts write them, counted in UTC: the fake reads the viewer's
// time zone back, and counts its example's days without it.
export class CalendarUtils {
  // The first day of each way of grouping that a day falls in: itself, its week's Monday, its month's
  // first.
  private readonly starts: Record<PeriodBucket, (day: string) => string> = {
    day: (day) => day,
    week: (day) => this.plus(day, -((this.dateOf(day).getUTCDay() + 6) % 7)),
    month: (day) => `${day.slice(0, 7)}-01`,
  };

  // The day after a bucket that starts on a day.
  private readonly nexts: Record<PeriodBucket, (start: string) => string> = {
    day: (start) => this.plus(start, 1),
    week: (start) => this.plus(start, 7),
    month: (start) => {
      const date = this.dateOf(start);
      return this.dayOf(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)));
    },
  };

  dayOf(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  plus(day: string, days: number): string {
    return this.dayOf(new Date(this.dateOf(day).getTime() + days * DAY_MS));
  }

  // How many days from one day to another, both counted.
  daysOf(from: string, to: string): number {
    return Math.round((this.dateOf(to).getTime() - this.dateOf(from).getTime()) / DAY_MS) + 1;
  }

  // Every day from one day to another, both included.
  daysFrom(from: string, to: string): string[] {
    return Array.from({ length: Math.max(this.daysOf(from, to), 0) }, (_, index) =>
      this.plus(from, index),
    );
  }

  // The first day of every bucket of a period: the first may come before the period's first day.
  bucketStarts(from: string, to: string, bucket: PeriodBucket): string[] {
    const starts: string[] = [];
    for (let start = this.starts[bucket](from); start <= to; start = this.nexts[bucket](start)) {
      starts.push(start);
    }
    return starts;
  }

  // The days of a bucket that lie in the period.
  daysOfBucket(start: string, bucket: PeriodBucket, from: string, to: string): string[] {
    const end = this.plus(this.nexts[bucket](start), -1);
    return this.daysFrom(start > from ? start : from, end < to ? end : to);
  }

  private dateOf(day: string): Date {
    return new Date(`${day}T00:00:00Z`);
  }
}
