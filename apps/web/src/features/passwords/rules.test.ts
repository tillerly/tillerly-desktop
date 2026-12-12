import { describe, expect, test } from 'vitest';
import {
  changePasswordValuesOf,
  EMPTY_CHANGE_PASSWORD,
  parseChangePassword,
  parseLinkPassword,
  PASSWORD_MIN,
} from './form';

// What the passwords' forms send, read by the contract first: a password link's form sends the
// token and the password, a short password the field refused; Change password with no current
// password, that field refused; a field changed keeps the other.
describe('changePasswordValuesOf', () => {
  test('Given a field changed, then that field, the other kept', () => {
    const typed = changePasswordValuesOf(EMPTY_CHANGE_PASSWORD, { current: 'old one' });

    expect(changePasswordValuesOf(typed, { password: 'a new password' })).toEqual({
      current: 'old one',
      password: 'a new password',
    });
  });
});

describe('What the passwords forms send, read by the contract first', () => {
  test("Given a password link's form, when its password is long enough, then the token and the password are sent; too short, the password is the field refused", () => {
    expect(parseLinkPassword('tok', { password: 'a long new password' })).toEqual({
      ok: true,
      body: { token: 'tok', password: 'a long new password' },
    });
    expect(parseLinkPassword('tok', { password: 'x'.repeat(PASSWORD_MIN - 1) })).toEqual({
      ok: false,
      invalid: new Set(['password']),
    });
  });

  test('Given Change password, when the current one is empty, then it is the field refused', () => {
    expect(parseChangePassword({ current: '', password: 'a long new password' })).toEqual({
      ok: false,
      invalid: new Set(['current']),
    });
  });
});
