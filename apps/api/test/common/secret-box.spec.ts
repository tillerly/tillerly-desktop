import { randomBytes } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { SecretBoxUtils } from '../../src/common/utils/secret-box.utils';

// The credentials' encryption (`SecretBoxUtils`): a value encrypted starts with v1:, holds no
// plaintext and decrypts back with its key; with another key, decrypting throws.
const box = new SecretBoxUtils();

describe('SecretBoxUtils', () => {
  test('Given a secret, when it is encrypted and decrypted with the same key, then the plaintext comes back', () => {
    // given
    const key = randomBytes(32);

    // when
    const value = box.encrypt({ key, plaintext: '{"token":"abc"}' });

    // then
    expect(value.startsWith('v1:')).toBe(true);
    expect(value).not.toContain('abc');
    expect(box.decrypt({ key, value })).toBe('{"token":"abc"}');
  });

  test('Given a secret encrypted with another key, when it is decrypted, then it throws', () => {
    // given
    const value = box.encrypt({ key: randomBytes(32), plaintext: 'secret' });

    // when
    const decrypt = () => box.decrypt({ key: randomBytes(32), value });

    // then
    expect(decrypt).toThrow();
  });
});
