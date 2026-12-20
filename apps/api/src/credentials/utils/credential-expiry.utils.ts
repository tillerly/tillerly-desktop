import { Injectable } from '@nestjs/common';
import { DAY_MS } from '../../common/common.constants';
import type { DomainError } from '../../common/domain-error';
import { ExpiryInThePast } from '../credentials.errors';
import { EXPIRING_WITHIN_DAYS } from '../credentials.constants';
import type { ExpiryInput } from '../credentials.interface';
import { DateFormatUtils } from '../../common/utils/date-format.utils';
import type { CredentialExpiry } from '../credentials.types';

// The days left in words, by how many: none on its last day, one, or more (MANY_DAYS and above).
const MANY_DAYS = 2;
const DAYS_LEFT_WORDS: Record<number, (daysLeft: number) => string> = {
  0: () => 'today',
  1: () => 'in 1 day',
  [MANY_DAYS]: (daysLeft) => `in ${daysLeft} days`,
};

// `CredentialExpiryUtils`: a credential's expiry state and days left (`of`), the days left in a
// sentence (`daysLeftWords`), the day it expired (`expiredOn`), a day formatted, the end of the last
// valid day the member picks (`endOfDay`), and the refusal of a day already past (`pastRefusalOf`).
@Injectable()
export class CredentialExpiryUtils {
  constructor(private readonly dates: DateFormatUtils) {}

  of({ expiresAt, now }: ExpiryInput): CredentialExpiry {
    if (!expiresAt) {
      return { state: 'none', daysLeft: null };
    }
    // The whole days before its last valid day: the expiry is that day's end, so a day picked a
    // week away is 7, and the last day itself 0 — never the part of a day counted as one.
    const daysLeft = Math.floor((expiresAt.getTime() - now.getTime()) / DAY_MS);
    if (expiresAt.getTime() <= now.getTime()) {
      return { state: 'expired', daysLeft };
    }
    return { state: daysLeft <= EXPIRING_WITHIN_DAYS ? 'expiring' : 'ok', daysLeft };
  }

  // "today" on its last valid day, else "in 1 day", "in 7 days": what a sentence of the service says.
  daysLeftWords(daysLeft: number): string {
    return DAYS_LEFT_WORDS[Math.min(Math.max(daysLeft, 0), MANY_DAYS)](daysLeft);
  }

  // The day it expired, when it did; null while it is valid or has no expiry.
  expiredOn({ expiresAt, now }: ExpiryInput): string | null {
    return expiresAt && this.of({ expiresAt, now }).state === 'expired'
      ? this.formatDay(expiresAt)
      : null;
  }

  // The day of an expiry as a sentence says it, in words ("1 Jan 2020"), as the dashboard writes it.
  formatDay(date: Date): string {
    return this.dates.dayInWordsOf(date);
  }

  // The day the user picks is the last valid day: the credential expires at the end of it.
  endOfDay(day: string): Date {
    return new Date(`${day}T23:59:59.999Z`);
  }

  // A day whose end is more than a day before now (D214): never saved, whatever the person's zone —
  // their today may still be UTC's yesterday. Null: no day, or one not past.
  pastRefusalOf(day: string | null | undefined, now: Date): DomainError | null {
    return day && this.endOfDay(day).getTime() < now.getTime() - DAY_MS
      ? new ExpiryInThePast(day)
      : null;
  }
}
