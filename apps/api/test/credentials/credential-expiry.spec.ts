import { describe, expect, test } from 'vitest';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// Proves the expiry states of `CredentialExpiryUtils.of`: `none` with no date, `expired`,
// `expiring` with its whole days left — a week away 7, its last day 0 —, and `ok`; `daysLeftWords`; and `pastRefusalOf`: a day already past refused — year 1, a
// year typed as two digits, the day before yesterday —, today, yesterday (the person's today, behind
// UTC's) and no day let through.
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

  test('Given a date within 14 days, when checked, then the state is expiring with the whole days left', () => {
    expect(expiry.of({ expiresAt: new Date('2026-10-05T23:59:59Z'), now: NOW })).toEqual({
      state: 'expiring',
      daysLeft: 5,
    });
  });

  test.each([
    ['a week away, picked in the morning', '2026-12-18T10:23:00Z', 7],
    ['a week away, picked a minute after midnight', '2026-12-18T00:01:00Z', 7],
    ['the day before', '2026-12-24T23:00:00Z', 1],
    ['its last day', '2026-12-25T10:00:00Z', 0],
  ])(
    'Given a credential valid to the end of 25 Dec, %s (%s), when checked, then it has %i days left',
    (_when, now, daysLeft) => {
      expect(
        expiry.of({ expiresAt: expiry.endOfDay('2026-12-25'), now: new Date(now) }).daysLeft,
      ).toBe(daysLeft);
    },
  );

  test('Given a date further away, when checked, then the state is ok', () => {
    expect(expiry.of({ expiresAt: new Date('2027-01-01T00:00:00Z'), now: NOW }).state).toBe('ok');
  });
});

describe('CredentialExpiryUtils.daysLeftWords', () => {
  test('Given the days left, when a sentence says them, then today on the last day, one day, or the days', () => {
    expect([0, 1, 7].map((days) => expiry.daysLeftWords(days))).toEqual([
      'today',
      'in 1 day',
      'in 7 days',
    ]);
  });
});

describe('CredentialExpiryUtils.pastRefusalOf (D214)', () => {
  test.each([
    ['year 1', '0001-01-01', 'EXPIRY_IN_THE_PAST'],
    ['a year typed as two digits', '0026-10-01', 'EXPIRY_IN_THE_PAST'],
    ['the day before yesterday', '2026-09-28', 'EXPIRY_IN_THE_PAST'],
    ['yesterday, a person’s today behind UTC’s', '2026-09-29', null],
    ['today', '2026-09-30', null],
    ['next year', '2027-09-30', null],
  ])('Given %s (%s), when it is checked, then the refusal is %s', (_what, day, code) => {
    expect(expiry.pastRefusalOf(day, NOW)?.code ?? null).toBe(code);
  });

  test('Given no day, or the expiry removed, when it is checked, then nothing is refused', () => {
    expect([expiry.pastRefusalOf(undefined, NOW), expiry.pastRefusalOf(null, NOW)]).toEqual([
      null,
      null,
    ]);
  });
});
