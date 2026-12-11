import { Injectable } from '@nestjs/common';
import { HOUR_MS } from '../../../common/common.constants';
import type { TriageWindowInput } from '../planning.interface';
import { DateFormatUtils } from '../../../common/utils/date-format.utils';

// The errors a triage reads: since its project's last
// successful triage started — what that one read up to — and at most as far back as its member
// chose, by hand or on its schedule. No gap and no error read twice, whatever the interval,
// within that window.
@Injectable()
export class TriageWindowUtils {
  constructor(private readonly dates: DateFormatUtils) {}

  // As the prompt's {{triageWindow}} says it: from `2026-10-05 08:42 UTC` to now (3 hours).
  of({ lastStart, maxHours, now }: TriageWindowInput): string {
    const from = new Date(Math.max(lastStart?.getTime() ?? 0, now.getTime() - maxHours * HOUR_MS));
    const hours = Math.max(1, Math.ceil((now.getTime() - from.getTime()) / HOUR_MS));
    return `from ${this.dates.minuteOf(from)} UTC to now (${hours} ${hours === 1 ? 'hour' : 'hours'})`;
  }
}
