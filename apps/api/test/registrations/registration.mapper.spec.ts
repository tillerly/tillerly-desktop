import { describe, expect, test } from 'vitest';
import { RegistrationMapper } from '../../src/registrations/registration.mapper';

const mapper = new RegistrationMapper();
const EXPIRES_AT = new Date('2026-11-28T12:15:00.000Z');

describe('RegistrationMapper', () => {
  test('Given a new registration, when its row is written, then every field is, its tries none', () => {
    expect(
      mapper.toSaveData({
        email: 'ada@acme.example',
        name: 'Ada',
        passwordHash: 'scrypt$hash',
        codeHash: 'hmac',
        expiresAt: EXPIRES_AT,
      }),
    ).toEqual({
      email: 'ada@acme.example',
      name: 'Ada',
      passwordHash: 'scrypt$hash',
      codeHash: 'hmac',
      tries: 0,
      expiresAt: EXPIRES_AT,
    });
  });

  test('Given a row read, when it is mapped, then the open registration has its id, email, name and password’s hash', () => {
    expect(
      mapper.toOpen({
        id: 'r1',
        email: 'ada@acme.example',
        name: 'Ada',
        passwordHash: 'scrypt$hash',
      }),
    ).toEqual({ id: 'r1', email: 'ada@acme.example', name: 'Ada', passwordHash: 'scrypt$hash' });
  });
});
