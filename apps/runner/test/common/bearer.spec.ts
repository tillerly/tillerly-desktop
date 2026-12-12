import { describe, expect, test } from 'vitest';
import { BearerUtils } from '../../src/common/utils/bearer.utils';

// BearerUtils, the Runner's own copy (D96): the token written in an Authorization header and read
// back, its scheme in any case; no header, no scheme, another scheme or a token of two words read
// as none.

const bearer = new BearerUtils();

describe('BearerUtils: the token of an Authorization header, one way for the API and the Runner', () => {
  test('Given a header the token was written in, when it is read, then it is the token, the scheme in any case', () => {
    const header = bearer.headerOf('abc_123-XYZ');

    expect(header).toBe('Bearer abc_123-XYZ');
    expect(bearer.tokenOf(header)).toBe('abc_123-XYZ');
    expect(bearer.tokenOf('bearer abc_123-XYZ')).toBe('abc_123-XYZ');
  });

  test.each([
    ['no header', undefined],
    ['a header of no scheme', 'abc_123-XYZ'],
    ['another scheme', 'Basic abc'],
    ['two words of token', 'Bearer abc def'],
  ])('Given %s, when its token is read, then there is none', (_, header) => {
    expect(bearer.tokenOf(header)).toBeNull();
  });
});
