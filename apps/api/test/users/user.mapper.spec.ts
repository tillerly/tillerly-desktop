import { describe, expect, test } from 'vitest';
import { UserMapper, userCredentialsSelect, userProfileSelect } from '../../src/users/user.mapper';

// The users' mapper (D115): a person who joins written with the invitation's email, their name and
// their password's hash, and no subject; a credentials row read, its hash null until chosen; only
// the credentials' select reads the hash, a profile never.
const mapper = new UserMapper();

describe('UserMapper (D115)', () => {
  test("Given a person who joins, when their user is written, then it carries the invitation's email, their name and their password's hash, and no subject", () => {
    expect(
      mapper.toNewUserData({ email: 'ezra@acme.com', name: 'Ezra', passwordHash: 'scrypt$hash' }),
    ).toEqual({ email: 'ezra@acme.com', name: 'Ezra', passwordHash: 'scrypt$hash' });
  });

  test("Given a user's credentials row, when it is read, then its id and its hash are answered, a hash null until chosen", () => {
    expect(mapper.toCredentials({ id: 'user-1', passwordHash: null })).toEqual({
      id: 'user-1',
      passwordHash: null,
    });
  });

  test("Given the selects, when they are read, then only the credentials' reads the password's hash: a profile never carries it", () => {
    expect(userCredentialsSelect).toHaveProperty('passwordHash', true);
    expect(userProfileSelect).not.toHaveProperty('passwordHash');
  });
});
