import { describe, expect, test } from 'vitest';
import { OneTimeCodeUtils } from '../../src/one-time-codes/utils/one-time-code.utils';
import { TEST_TOKEN_KEY, testSecretTokens } from '../common/test-config';

// `OneTimeCodeUtils` (D189): every code six digits, leading zeros kept; its HMAC with the key the
// same each time, never the code, and another with another key.
const codes = new OneTimeCodeUtils(testSecretTokens());

describe('OneTimeCodeUtils', () => {
  test('Given many codes made, when they are read, then each is six digits, leading zeros kept', () => {
    const made = Array.from({ length: 500 }, () => codes.newCode());

    expect(made.every((code) => /^\d{6}$/.test(code))).toBe(true);
    expect(new Set(made).size).toBeGreaterThan(490);
  });

  test('Given a code, when it is hashed with the key, then the HMAC is the same each time, never the code, and another key gives another', () => {
    const hash = codes.hashOf('012345', TEST_TOKEN_KEY);

    expect(codes.hashOf('012345', TEST_TOKEN_KEY)).toBe(hash);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain('012345');
    expect(codes.hashOf('012345', Buffer.alloc(32, 1))).not.toBe(hash);
    expect(codes.hashOf('012346', TEST_TOKEN_KEY)).not.toBe(hash);
  });
});
