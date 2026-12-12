import { Injectable } from '@nestjs/common';
import { DAY_MS } from '../../common/common.constants';
import { EXPIRING_WITHIN_DAYS } from '../credentials.constants';
import type { ExpiryInput } from '../credentials.interface';
import { DateFormatUtils } from '../../common/utils/date-format.utils';
import type { CredentialExpiry } from '../credentials.types';

// `CredentialExpiryUtils`: a credential's expiry state and days left (`of`), the day it expired
// (`expiredOn`), a day formatted, and the end of the last valid day the member picks (`endOfDay`).
@Injectable()
export class CredentialExpiryUtils {
  constructor(private readonly dates: DateFormatUtils) {}

  of({ expiresAt, now }: ExpiryInput): CredentialExpiry {
    if (!expiresAt) {
      return { state: 'none', daysLeft: null };
    }
    const daysLeft = Math.ceil((expiresAt.getTime() - now.getTime()) / DAY_MS);
    if (expiresAt.getTime() <= now.getTime()) {
      return { state: 'expired', daysLeft };
    }
    return { state: daysLeft <= EXPIRING_WITHIN_DAYS ? 'expiring' : 'ok', daysLeft };
  }

  // The day it expired, when it did; null while it is valid or has no expiry.
  expiredOn({ expiresAt, now }: ExpiryInput): string | null {
    return expiresAt && this.of({ expiresAt, now }).state === 'expired'
      ? this.formatDay(expiresAt)
      : null;
  }

  formatDay(date: Date): string {
    return this.dates.dayOf(date);
  }

  // The day the user picks is the last valid day: the credential expires at the end of it.
  endOfDay(day: string): Date {
    return new Date(`${day}T23:59:59.999Z`);
  }
}
