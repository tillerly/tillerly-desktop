import { describe, expect, test } from 'vitest';
import { OneTimeCodeMapper } from '../../src/one-time-codes/one-time-code.mapper';

// `OneTimeCodeMapper` (D189): a registration's new code written with every field, its name and
// password's hash among them, its tries none; a password reset's with neither; each row mapped to
// its open code, a registration's with its details, a reset's with none.
const mapper = new OneTimeCodeMapper();
const EXPIRES_AT = new Date('2026-11-28T12:15:00.000Z');
const DETAILS = { name: 'Ada', passwordHash: 'scrypt$hash' };

describe('OneTimeCodeMapper', () => {
  test('Given a registration’s new code, when its row is written, then every field is, its name and password’s hash among them, its tries none', () => {
    expect(
      mapper.toSaveData({
        purpose: 'registration',
        email: 'ada@acme.example',
        details: DETAILS,
        codeHash: 'hmac',
        expiresAt: EXPIRES_AT,
      }),
    ).toEqual({
      purpose: 'registration',
      email: 'ada@acme.example',
      name: 'Ada',
      passwordHash: 'scrypt$hash',
      codeHash: 'hmac',
      tries: 0,
      expiresAt: EXPIRES_AT,
    });
  });

  test('Given a password reset’s new code, when its row is written, then its name and password’s hash are null', () => {
    expect(
      mapper.toSaveData({
        purpose: 'password_reset',
        email: 'ada@acme.example',
        details: null,
        codeHash: 'hmac',
        expiresAt: EXPIRES_AT,
      }),
    ).toEqual({
      purpose: 'password_reset',
      email: 'ada@acme.example',
      name: null,
      passwordHash: null,
      codeHash: 'hmac',
      tries: 0,
      expiresAt: EXPIRES_AT,
    });
  });

  test('Given a registration’s row a try was counted against, when it is mapped, then the open code carries its details', () => {
    expect(
      mapper.toOpen({
        id: 'c1',
        purpose: 'registration',
        email: 'ada@acme.example',
        name: 'Ada',
        passwordHash: 'scrypt$hash',
      }),
    ).toEqual({ id: 'c1', purpose: 'registration', email: 'ada@acme.example', details: DETAILS });
  });

  test('Given a password reset’s row, when it is mapped, then the open code has no details', () => {
    expect(
      mapper.toOpen({
        id: 'c2',
        purpose: 'password_reset',
        email: 'ada@acme.example',
        name: null,
        passwordHash: null,
      }),
    ).toEqual({ id: 'c2', purpose: 'password_reset', email: 'ada@acme.example', details: null });
  });
});
