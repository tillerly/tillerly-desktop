import { Injectable } from '@nestjs/common';
import { SECOND_MS } from '../../common/common.constants';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { SignInCookie } from '../../config/config.interface';
import type { IssuedSignIn } from '../sign-ins.interface';

// The cookie that carries a sign-in's token (D115): HttpOnly, so no script of a page reads it;
// SameSite=Strict, so no other site's page makes the browser send it — the dashboard's calls are of its
// own origin —; on every path; Secure with the __Host- prefix online (AppConfig.signInCookie).
@Injectable()
export class SignInCookieUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // The token of the sign-in's cookie in a Cookie header; null when the header carries none.
  tokenOf(header: string | undefined, cookie: SignInCookie): string | null {
    const prefix = `${cookie.name}=`;
    const pair = (header ?? '')
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    const token = pair?.slice(prefix.length) ?? '';
    return token === '' ? null : token;
  }

  // The Set-Cookie of a sign-in begun: it lasts as long as the sign-in may.
  setOf(cookie: SignInCookie, { token, maxAgeMs }: IssuedSignIn): string {
    return this.headerOf(cookie, token, Math.floor(maxAgeMs / SECOND_MS));
  }

  // The Set-Cookie that makes the browser forget it.
  clearedOf(cookie: SignInCookie): string {
    return this.headerOf(cookie, '', 0);
  }

  private headerOf(cookie: SignInCookie, value: string, maxAgeSeconds: number): string {
    return [
      `${cookie.name}=${value}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      `Max-Age=${maxAgeSeconds}`,
      ...this.optional.itemsWhen(cookie.secure, ['Secure']),
    ].join('; ');
  }
}
