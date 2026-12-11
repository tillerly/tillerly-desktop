import { describe, expect, test } from 'vitest';
import {
  changePasswordValuesOf,
  EMPTY_CHANGE_PASSWORD,
  parseChangePassword,
  PASSWORD_LINK_HOURS,
} from './form';

// Change password and the password link's life, in the control panel.

describe('changePasswordValuesOf', () => {
  test('Given a field changed, then that field, the other kept', () => {
    const typed = changePasswordValuesOf(EMPTY_CHANGE_PASSWORD, { current: 'old one' });

    expect(changePasswordValuesOf(typed, { password: 'a new password' })).toEqual({
      current: 'old one',
      password: 'a new password',
    });
  });
});

describe('parseChangePassword', () => {
  test('Given no current password and a short new one, then both are refused', () => {
    const result = parseChangePassword({ current: '', password: 'short' });

    expect(result.ok ? [] : Array.from(result.invalid).sort()).toEqual(['current', 'password']);
  });
});

describe('PASSWORD_LINK_HOURS', () => {
  test('Given the API’s life of a password link, then a whole number of hours', () => {
    expect(Number.isInteger(PASSWORD_LINK_HOURS) && PASSWORD_LINK_HOURS > 0).toBe(true);
  });
});
