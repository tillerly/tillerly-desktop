import { describe, expect, test } from 'vitest';
import { TEST_TOKEN_KEY, testSecretTokens } from './test-config';

// The secrets the API issues and the hash each is kept by (D95): 32 random bytes in base64url, two
// never alike; the hash the HMAC-SHA256 with the key in both encodings its rows hold, another key
// another hash, and a plain SHA-256 of the token matching nothing.
const secrets = testSecretTokens();

// A secret and its hashes with TEST_TOKEN_KEY, computed once with Node's crypto; and its plain SHA-256,
// as the rows held it before the key.
const SECRET = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';
const HMAC_HEX = '45a51fbad491cd0abad84d37f2872782a458680ec766115f412a387574fdd8bc';
const HMAC_BASE64URL = 'RaUfutSRzQq62E038ocngqRYaA7HZhFfQSo4dXT92Lw';
const PLAIN_SHA256_HEX = '983acfd6086a2613caaf3ac7fa2138d6930e9c2c36ce3a9a230b0d8fb16bc4e7';

describe('SecretTokenUtils: the secrets the API issues, and the hash each is kept by', () => {
  test('Given two secrets issued, when they are compared, then each is 32 random bytes in base64url, and they differ', () => {
    const secret = secrets.newSecret();

    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(secrets.newSecret()).not.toBe(secret);
  });

  test('Given a secret and the key, when it is hashed in each encoding its rows are kept in, then the hash is its HMAC-SHA256 with that key there (D95)', () => {
    expect(secrets.hashOf(SECRET, TEST_TOKEN_KEY, 'hex')).toBe(HMAC_HEX);
    expect(secrets.hashOf(SECRET, TEST_TOKEN_KEY, 'base64url')).toBe(HMAC_BASE64URL);
  });

  test('Given another key, when the same secret is hashed, then the hash differs: the rows alone let nobody try a code or a token against them', () => {
    expect(secrets.hashOf(SECRET, Buffer.alloc(32, 9), 'hex')).not.toBe(HMAC_HEX);
  });

  test('Given a hash written before the key, a plain SHA-256, when the secret is hashed now, then it does not match: each Runner pairs again once', () => {
    expect(secrets.hashOf(SECRET, TEST_TOKEN_KEY, 'hex')).not.toBe(PLAIN_SHA256_HEX);
  });
});
