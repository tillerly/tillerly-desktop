import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import type { SignInCookie } from '../../config/config.interface';
import { DESKTOP_HEADERS } from '@tillerly/runner/protocol/desktop/desktop.constants';
import { NO_STORE } from '../sign-ins.constants';
import type { IssuedSignIn } from '../sign-ins.interface';
import type { SignInKind } from '../sign-ins.types';
import { SignInCookieUtils } from './sign-in-cookie.utils';

// How the answer of a route that begins or ends a sign-in carries it (D115, D175), by where the
// sign-in is: a browser's in its cookie, set or cleared; Tillerly Desktop's token in the
// `Tillerly-Sign-In-Token` header, never a cookie, which the main process keeps and strips before its
// window reads the answer — and nothing to clear on its sign-out, the main process forgetting the token
// itself. The body is the same for both.
@Injectable()
export class SignInAnswerUtils {
  private readonly beginnings: Record<
    SignInKind,
    (response: Response, issued: IssuedSignIn, cookie: SignInCookie) => void
  > = {
    browser: (response, issued, cookie) =>
      response.setHeader('Set-Cookie', this.cookies.setOf(cookie, issued)),
    desktop: (response, issued) => {
      response.setHeader(DESKTOP_HEADERS.signInToken, issued.token);
      response.setHeader('Cache-Control', NO_STORE);
    },
  };

  private readonly endings: Record<SignInKind, (response: Response, cookie: SignInCookie) => void> =
    {
      browser: (response, cookie) =>
        response.setHeader('Set-Cookie', this.cookies.clearedOf(cookie)),
      desktop: () => undefined,
    };

  constructor(private readonly cookies: SignInCookieUtils) {}

  // A sign-in begun: its token where its client reads it.
  begun(response: Response, issued: IssuedSignIn, cookie: SignInCookie): void {
    this.beginnings[issued.client.kind](response, issued, cookie);
  }

  // A sign-in ended: a browser told to forget its cookie.
  ended(response: Response, kind: SignInKind, cookie: SignInCookie): void {
    this.endings[kind](response, cookie);
  }
}
