import { describe, expect, test } from 'vitest';
import { PlatformTokenRejected } from '../../src/platform/platform.errors';
import { PlatformTokenUtils } from '../../src/platform/utils/platform-token.utils';
import { TEST_PLATFORM_TOKEN, TEST_TOKEN_KEY, testSecretTokens } from '../common/test-config';

// The platform's token compared (D114): the token passes; another of the same length, a shorter, a
// longer, one in another case, an empty one and none refused PLATFORM_TOKEN_REQUIRED, the refusal
// never naming the token.
const tokens = new PlatformTokenUtils(testSecretTokens());
const check = { platformToken: TEST_PLATFORM_TOKEN, tokenKey: TEST_TOKEN_KEY };

describe('PlatformTokenUtils (D114)', () => {
  test("Given the platform's token, when it is checked, then nothing refuses it", () => {
    expect(tokens.refusalOf(TEST_PLATFORM_TOKEN, check)).toBeNull();
  });

  test.each([
    ['another token of the same length', Buffer.alloc(32, 8).toString('base64')],
    ['a shorter one', 'short'],
    ['a longer one', `${TEST_PLATFORM_TOKEN}${TEST_PLATFORM_TOKEN}`],
    ['the token in another case', TEST_PLATFORM_TOKEN.toLowerCase()],
    ['an empty one', ''],
    ['none', null],
  ])('Given %s, when it is checked, then it is refused PLATFORM_TOKEN_REQUIRED', (_case, sent) => {
    const refusal = tokens.refusalOf(sent, check);

    expect(refusal).toBeInstanceOf(PlatformTokenRejected);
    expect(refusal?.code).toBe('PLATFORM_TOKEN_REQUIRED');
    expect(refusal?.message).not.toContain(TEST_PLATFORM_TOKEN);
  });
});
