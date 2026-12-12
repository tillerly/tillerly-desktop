import type { Response } from 'express';
import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';
import { SignInAnswerUtils } from '../../src/sign-ins/utils/sign-in-answer.utils';
import { SignInCookieUtils } from '../../src/sign-ins/utils/sign-in-cookie.utils';

// Where an answer carries a sign-in (D115, D175): a browser's in its cookie, no header carrying its
// token; a desktop's in Tillerly-Sign-In-Token, kept by no cache, no cookie set; a sign-out
// clearing a browser's cookie and setting nothing for a desktop.
const answers = new SignInAnswerUtils(new SignInCookieUtils(new OptionalUtils()));
const COOKIE = { name: 'tillerly_sign_in', secure: false };

// A response that keeps the headers set on it, in their order.
const recorded = () => {
  const headers = new Map<string, string>();
  const response = {
    setHeader: (name: string, value: string) => headers.set(name, value),
  } as unknown as Response;
  return { headers, response };
};

describe('SignInAnswerUtils: where an answer carries a sign-in (D115, D175)', () => {
  test("Given a browser's sign-in begun, when answered, then its cookie is set and no header carries its token", () => {
    const { headers, response } = recorded();

    answers.begun(response, { token: 'abc', maxAgeMs: 60_000, client: BROWSER_SIGN_IN }, COOKIE);

    expect(Array.from(headers.keys())).toEqual(['Set-Cookie']);
    expect(headers.get('Set-Cookie')).toMatch(/^tillerly_sign_in=abc; /);
  });

  test('Given a desktop sign-in begun, when answered, then its token is in Tillerly-Sign-In-Token, kept by no cache, and no cookie is set', () => {
    const { headers, response } = recorded();

    answers.begun(
      response,
      { token: 'abc', maxAgeMs: 60_000, client: { kind: 'desktop', deviceName: 'MacBook' } },
      COOKIE,
    );

    expect(Object.fromEntries(headers)).toEqual({
      'tillerly-sign-in-token': 'abc',
      'Cache-Control': 'no-store',
    });
  });

  test("Given a sign-out, when answered, then a browser's cookie is cleared and a desktop's answer sets nothing", () => {
    const browser = recorded();
    const desktop = recorded();

    answers.ended(browser.response, 'browser', COOKIE);
    answers.ended(desktop.response, 'desktop', COOKIE);

    expect(browser.headers.get('Set-Cookie')).toMatch(/Max-Age=0/);
    expect(desktop.headers.size).toBe(0);
  });
});
