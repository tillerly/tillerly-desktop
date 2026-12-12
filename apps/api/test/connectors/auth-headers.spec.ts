import { describe, expect, test } from 'vitest';
import { AuthHeadersUtils } from '../../src/connectors/utils/auth-headers.utils';

// AuthHeadersUtils.build: a basic credential sends base64 `email:token`, a bearer its token, a key
// pair (Datadog's) both keys.

const auth = new AuthHeadersUtils();

describe('AuthHeadersUtils.build', () => {
  test('Given a basic credential, when headers are built, then it sends base64 email:token', () => {
    // when
    const headers = auth.build({
      scheme: 'basic',
      username: 'me@example.com',
      secret: { token: 't0k' },
    });

    // then
    expect(headers).toEqual({
      Authorization: `Basic ${Buffer.from('me@example.com:t0k').toString('base64')}`,
    });
  });

  test('Given a bearer credential, when headers are built, then it sends the token', () => {
    expect(auth.build({ scheme: 'bearer', username: null, secret: { token: 'abc' } })).toEqual({
      Authorization: 'Bearer abc',
    });
  });

  test('Given a key pair, as Datadog has, when headers are built, then it sends both keys', () => {
    expect(
      auth.build({
        scheme: 'key_pair',
        username: null,
        secret: { apiKey: 'a', applicationKey: 'b' },
      }),
    ).toEqual({
      DD_API_KEY: 'a',
      DD_APPLICATION_KEY: 'b',
    });
  });
});
