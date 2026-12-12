import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { DAY_MS } from '../../src/common/common.constants';
import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';
import { SignInCookieUtils } from '../../src/sign-ins/utils/sign-in-cookie.utils';

// The cookie of a sign-in (D115): the token of its name in a Cookie header, none when it is missing
// or empty; in development HttpOnly, SameSite=Strict, Path=/, 30 days, not Secure; online with the
// __Host- prefix and Secure; cleared, emptied with Max-Age=0.
const cookies = new SignInCookieUtils(new OptionalUtils());
const PLAIN = { name: 'tillerly_sign_in', secure: false };
const SECURE = { name: '__Host-tillerly_sign_in', secure: true };

describe('SignInCookieUtils: the cookie of a sign-in (D115)', () => {
  test('Given a Cookie header, when its sign-in is read, then the token of its name is answered, and none when it is missing or empty', () => {
    expect(cookies.tokenOf('theme=dark; tillerly_sign_in=abc_-123; other=x', PLAIN)).toBe(
      'abc_-123',
    );
    expect(cookies.tokenOf('xtillerly_sign_in=abc', PLAIN)).toBeNull();
    expect(cookies.tokenOf('tillerly_sign_in=', PLAIN)).toBeNull();
    expect(cookies.tokenOf(undefined, PLAIN)).toBeNull();
    expect(cookies.tokenOf('tillerly_sign_in=abc', SECURE)).toBeNull();
  });

  test('Given a sign-in begun in development, when its cookie is set, then it is HttpOnly, SameSite=Strict, on every path, for 30 days, and not Secure', () => {
    expect(
      cookies.setOf(PLAIN, { token: 'abc', maxAgeMs: 30 * DAY_MS, client: BROWSER_SIGN_IN }),
    ).toBe('tillerly_sign_in=abc; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000');
  });

  test('Given a sign-in begun online, when its cookie is set, then it has the __Host- prefix and is Secure', () => {
    expect(
      cookies.setOf(SECURE, { token: 'abc', maxAgeMs: 30 * DAY_MS, client: BROWSER_SIGN_IN }),
    ).toBe(
      '__Host-tillerly_sign_in=abc; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000; Secure',
    );
  });

  test('Given a sign-out, when its cookie is cleared, then it is emptied and expires at once', () => {
    expect(cookies.clearedOf(SECURE)).toBe(
      '__Host-tillerly_sign_in=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure',
    );
  });
});
