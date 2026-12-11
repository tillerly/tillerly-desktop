import { describe, expect, test } from 'vitest';
import { PasswordResetMapper } from '../../src/password-resets/password-reset.mapper';

describe('PasswordResetMapper', () => {
  test('Given a new reset, when its row is written, then its person, code’s HMAC and expiry are, its tries none', () => {
    const expiresAt = new Date('2026-11-28T12:15:00.000Z');

    expect(
      new PasswordResetMapper().toSaveData({ userId: 'u1', codeHash: 'hmac', expiresAt }),
    ).toEqual({ userId: 'u1', codeHash: 'hmac', tries: 0, expiresAt });
  });

  test('Given a row a code was counted against, when it is mapped, then the open reset has its id', () => {
    expect(new PasswordResetMapper().toOpen({ id: 'p1' })).toEqual({ id: 'p1' });
  });
});
