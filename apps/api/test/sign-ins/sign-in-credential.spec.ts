import { describe, expect, test } from 'vitest';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { SignInCookieUtils } from '../../src/sign-ins/utils/sign-in-cookie.utils';
import { SignInCredentialUtils } from '../../src/sign-ins/utils/sign-in-credential.utils';

// The sign-in a request presents (D175): a browser's token from the sign-in's cookie, Tillerly
// Desktop's from a bearer, and none for both or neither: one identity per request.
const credentials = new SignInCredentialUtils(
  new BearerUtils(),
  new SignInCookieUtils(new OptionalUtils()),
  new OptionalUtils(),
);
const COOKIE = { name: 'tillerly_sign_in', secure: false };

describe('SignInCredentialUtils: the sign-in a request presents (D175)', () => {
  test("Given a Cookie header with the sign-in's cookie, when read, then a browser's token is answered", () => {
    expect(
      credentials.credentialOf(
        { authorization: undefined, cookie: 'theme=dark; tillerly_sign_in=abc' },
        COOKIE,
      ),
    ).toEqual({ kind: 'browser', token: 'abc' });
  });

  test("Given a bearer, when read, then Tillerly Desktop's token is answered", () => {
    expect(
      credentials.credentialOf({ authorization: 'Bearer xyz', cookie: 'theme=dark' }, COOKIE),
    ).toEqual({ kind: 'desktop', token: 'xyz' });
  });

  test('Given both, or neither, when read, then none is answered: one identity per request', () => {
    expect(
      credentials.credentialOf(
        { authorization: 'Bearer xyz', cookie: 'tillerly_sign_in=abc' },
        COOKIE,
      ),
    ).toBeNull();
    expect(credentials.credentialOf({ authorization: undefined, cookie: undefined }, COOKIE)).toBe(
      null,
    );
  });
});
