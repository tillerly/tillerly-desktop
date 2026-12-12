import { describe, expect, test } from 'vitest';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// Proves the expiry states of `CredentialExpiryUtils.of`: `none` with no date, `expired`,
// `expiring` with its days left, and `ok`.
const expiry = new CredentialExpiryUtils(new DateFormatUtils());

const NOW = new Date('2026-09-30T12:00:00Z');

describe('CredentialExpiryUtils.of', () => {
  test('Given no expiry date, when checked, then the state is none', () => {
    expect(expiry.of({ expiresAt: null, now: NOW })).toEqual({ state: 'none', daysLeft: null });
  });

  test('Given a date in the past, when checked, then the state is expired', () => {
    expect(expiry.of({ expiresAt: new Date('2026-09-29T23:59:59Z'), now: NOW }).state).toBe(
      'expired',
    );
  });

  test('Given a date within 14 days, when checked, then the state is expiring with the days left', () => {
    expect(expiry.of({ expiresAt: new Date('2026-10-05T23:59:59Z'), now: NOW })).toEqual({
      state: 'expiring',
      daysLeft: 6,
    });
  });

  test('Given a date further away, when checked, then the state is ok', () => {
    expect(expiry.of({ expiresAt: new Date('2027-01-01T00:00:00Z'), now: NOW }).state).toBe('ok');
  });
});
