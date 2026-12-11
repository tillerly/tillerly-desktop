import { describe, expect, test } from 'vitest';
import type { KeychainAccount } from '../../src/config/config.types';
import { KeychainSecretsUtils } from '../../src/config/utils/keychain-secrets.utils';
import { MemoryKeychain } from './keychain-doubles';

// The API's secrets on a person's machine (D184), over a keychain in memory: the system's is
// never reached by a test.

const KEY = Buffer.alloc(32, 3).toString('base64');

describe('KeychainSecretsUtils', () => {
  test('Given an item in the keychain, when its secret is asked, then it is the item, and nothing is written', () => {
    const keychain = new MemoryKeychain(new Map<KeychainAccount, string>([['tokenKey', KEY]]));

    expect(new KeychainSecretsUtils(keychain).secretOf('tokenKey')).toBe(KEY);
    expect(keychain.written).toEqual([]);
  });

  test.each<[KeychainAccount, RegExp, number]>([
    ['tokenKey', /^[A-Za-z0-9+/]+=*$/, 32],
    ['credentialsKey', /^[A-Za-z0-9+/]+=*$/, 32],
    ['platformToken', /^[A-Za-z0-9+/]+=*$/, 32],
    ['localSecret', /^[\w-]+$/, 32],
  ])(
    'Given no %s at the first start, when it is asked, then one of random bytes is made, written once and kept: the next start reads it',
    (account, encoding, bytes) => {
      const keychain = new MemoryKeychain();
      const secrets = new KeychainSecretsUtils(keychain);

      const made = secrets.secretOf(account);

      expect(made).toMatch(encoding);
      expect(Buffer.from(made, account === 'localSecret' ? 'base64url' : 'base64')).toHaveLength(
        bytes,
      );
      expect(secrets.secretOf(account)).toBe(made);
      expect(keychain.written).toEqual([account]);
    },
  );

  test('Given two machines, when each makes its secrets, then they differ', () => {
    const one = new KeychainSecretsUtils(new MemoryKeychain()).secretOf('localSecret');
    const other = new KeychainSecretsUtils(new MemoryKeychain()).secretOf('localSecret');

    expect(one).not.toBe(other);
  });

  test("Given PostgreSQL's socket folder, when the database's URL is built, then it is the API's own role tillerly_api on the database tillerly, on that socket, with no password", () => {
    expect(
      new KeychainSecretsUtils(new MemoryKeychain()).databaseUrlOf(
        '/Users/ada/Library/Application Support/Tillerly/pg',
      ),
    ).toBe(
      'postgresql://tillerly_api@localhost/tillerly?host=%2FUsers%2Fada%2FLibrary%2FApplication%20Support%2FTillerly%2Fpg',
    );
  });
});
