import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import type { MemberStay, PeriodWindow } from '../../common/common.interface';

// The SQL of a window of days read in a time zone (Outcomes, D149): the instant a day begins
// there, whether an instant is in the window, which period and which bucket it falls in, and the
// members' stays a row is counted in. The column is the caller's, written as the repository's own
// constant SQL; every value is a parameter.
@Injectable()
export class PeriodSqlUtils {
  // The instant a calendar day begins in the window's time zone.
  dayStart(day: string, { tz }: PeriodWindow): Prisma.Sql {
    return Prisma.sql`((${day}::date)::timestamp AT TIME ZONE ${tz})`;
  }

  // The column's instant is in the window: from the previous period's first day to the day after the
  // current one's last.
  within(column: Prisma.Sql, window: PeriodWindow): Prisma.Sql {
    return Prisma.sql`${column} >= ${this.dayStart(window.previousFrom, window)} AND ${column} < ${this.dayStart(window.to, window)}`;
  }

  // 'previous' before the current period's first day, 'current' from it.
  periodOf(column: Prisma.Sql, window: PeriodWindow): Prisma.Sql {
    return Prisma.sql`CASE WHEN ${column} < ${this.dayStart(window.currentFrom, window)} THEN 'previous' ELSE 'current' END`;
  }

  // The first day of the column's bucket in the window's time zone (a week from its Monday).
  bucketOf(column: Prisma.Sql, { bucket, tz }: PeriodWindow): Prisma.Sql {
    return Prisma.sql`to_char(date_trunc(${bucket}, ${column} AT TIME ZONE ${tz}), 'YYYY-MM-DD')`;
  }

  // The stays as rows (group_key, member_id, from_at, to_at), for a join on the member and the instant.
  stays(stays: readonly MemberStay[]): Prisma.Sql {
    return Prisma.sql`unnest(
      ${stays.map((stay) => stay.group)}::text[],
      ${stays.map((stay) => stay.memberId)}::text[],
      ${stays.map((stay) => stay.from)}::timestamptz[],
      ${stays.map((stay) => stay.to)}::timestamptz[]
    ) AS stay(group_key, member_id, from_at, to_at)`;
  }

  // The row's member was in the stay at the column's instant.
  inStay(member: Prisma.Sql, column: Prisma.Sql): Prisma.Sql {
    return Prisma.sql`stay.member_id = ${member}
      AND (stay.from_at IS NULL OR ${column} >= stay.from_at)
      AND (stay.to_at IS NULL OR ${column} < stay.to_at)`;
  }
}
