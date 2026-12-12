import { describe, expect, test } from 'vitest';
import { ConcurrencyGate } from '../../src/common/concurrency-gate';
import { NOBODYS_PASSWORD_HASH } from '../../src/users/users.constants';
import { PasswordUtils } from '../../src/users/utils/password.utils';

// A password kept as scrypt (D115): a hash names scrypt and its parameters, carries its own salt
// and never the password; only the right password matches, nobody's hash none; a sign-in's
// credentials answer the user for their own password only, nobody for an email with no user or a
// user with no password; a password that is the email, whatever its case or spaces,
// PASSWORD_IS_EMAIL.
const passwords = new PasswordUtils(new ConcurrencyGate(1));
const PASSWORD = 'correct horse battery';

describe('PasswordUtils: a password kept as scrypt (D115)', () => {
  test('Given a password, when it is hashed, then the hash names scrypt and its parameters, carries a salt of its own, and never the password', async () => {
    const first = await passwords.hash(PASSWORD);
    const second = await passwords.hash(PASSWORD);

    expect(first).toMatch(/^scrypt\$32768\$8\$1\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
    expect(first).not.toBe(second);
    expect(first).not.toContain(PASSWORD);
  });

  test('Given a hash, when the right password and another are checked, then only the right one matches', async () => {
    const hash = await passwords.hash(PASSWORD);

    expect(await passwords.matches(PASSWORD, hash)).toBe(true);
    expect(await passwords.matches('correct horse battery ', hash)).toBe(false);
    expect(await passwords.matches('', hash)).toBe(false);
  });

  test.each([
    ['empty', ''],
    ['of another algorithm', 'bcrypt$10$abc$def'],
    ['with a parameter that is no number', 'scrypt$N$8$1$abc$def'],
    ['missing its key', 'scrypt$32768$8$1$abc'],
  ])(
    'Given a hash %s, when a password is checked against it, then it matches nothing',
    async (_case, hash) => {
      expect(await passwords.matches(PASSWORD, hash)).toBe(false);
    },
  );

  test("Given nobody's hash, when any password is checked against it, then it matches nothing", async () => {
    expect(await passwords.matches(PASSWORD, NOBODYS_PASSWORD_HASH)).toBe(false);
  });

  test('Given the credentials of a sign-in, when they are checked, then the user is answered only for their own password, and nobody for an email with no user or a user with no password', async () => {
    const hash = await passwords.hash(PASSWORD);

    expect(
      await passwords.userWhosePasswordIs({ id: 'user-1', passwordHash: hash }, PASSWORD),
    ).toBe('user-1');
    expect(
      await passwords.userWhosePasswordIs({ id: 'user-1', passwordHash: hash }, 'wrong password'),
    ).toBeNull();
    expect(
      await passwords.userWhosePasswordIs({ id: 'user-1', passwordHash: null }, PASSWORD),
    ).toBeNull();
    expect(await passwords.userWhosePasswordIs(null, PASSWORD)).toBeNull();
  });

  test("Given a password that is the person's email, whatever its case or spaces, when it is checked, then it is refused PASSWORD_IS_EMAIL", () => {
    expect(passwords.refusalOf('ada@example.com', ' Ada@Example.com ')).toMatchObject({
      code: 'PASSWORD_IS_EMAIL',
    });
    expect(passwords.refusalOf('ada@example.com', PASSWORD)).toBeNull();
  });
});
