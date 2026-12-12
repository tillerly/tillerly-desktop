import { Injectable } from '@nestjs/common';
import { HOUR_MS } from '../../common/common.constants';
import {
  DEFAULT_TRIAGE_INTERVAL_HOURS,
  DEFAULT_TRIAGE_WINDOW_HOURS,
} from '../triage-schedules.constants';
import type {
  ScheduleChange,
  ScheduleFacts,
  TriageAsk,
  TriageChangeFacts,
  TriageScheduleRecord,
} from '../triage-schedules.interface';
import type { TriageWindowHours } from '../triage-schedules.types';

// The rules of a member's triage schedule: every N hours or off (`everyHoursOf`), how far back it
// reads (`windowOf`), the schedule a project's change gives (`triageChange`, `triageChangeOf`) and
// its next run (`nextRunAt`).
@Injectable()
export class ScheduleUtils {
  // A member's triage is on every N hours, or off (no schedule yet is off).
  everyHoursOf(schedule: TriageScheduleRecord | null): number | null {
    return schedule?.enabled ? schedule.intervalHours : null;
  }

  // How far back a member's triage reads, at most: as they chose, else the default.
  windowOf(schedule: TriageScheduleRecord | null): TriageWindowHours {
    return schedule?.maxWindowHours ?? DEFAULT_TRIAGE_WINDOW_HOURS;
  }

  // The schedule a change gives the member's triage: none when the change does not ask.
  triageChangeOf({ current, lastRunAt, asked, now }: TriageAsk): ScheduleChange | undefined {
    return asked ? this.triageChange({ current, lastRunAt, ...asked, now }) : undefined;
  }

  // The schedule a triage gets when it is set to every N hours, or off. Off keeps its interval, and a
  // window left out stays as it is.
  triageChange({
    current,
    lastRunAt,
    everyHours,
    maxWindowHours,
    now,
  }: TriageChangeFacts): ScheduleChange {
    const next = {
      enabled: everyHours !== null,
      intervalHours: everyHours ?? current?.intervalHours ?? DEFAULT_TRIAGE_INTERVAL_HOURS,
    };
    return {
      ...next,
      maxWindowHours: maxWindowHours ?? this.windowOf(current),
      nextRunAt: this.nextRunAt({ current, lastRunAt, next, now }),
    };
  }

  // When a schedule runs next: never while it is off, now when it was just turned on, else one
  // interval after the project's last triage (and never in the past).
  nextRunAt({ current, lastRunAt, next, now }: ScheduleFacts): Date | null {
    return next.enabled
      ? current?.enabled
        ? this.afterLastRun(lastRunAt, next.intervalHours, now)
        : now
      : null;
  }

  private afterLastRun(lastRunAt: Date | null, intervalHours: number, now: Date): Date {
    const base = lastRunAt?.getTime() ?? now.getTime();
    return new Date(Math.max(now.getTime(), base + intervalHours * HOUR_MS));
  }
}
