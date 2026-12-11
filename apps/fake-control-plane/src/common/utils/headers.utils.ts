import type { IncomingHttpHeaders } from 'node:http';
import { BEARER, SIGN_IN_COOKIE } from '../../identity/identity.constants';
import type { PresentedTokens } from '../../identity/identity.interface';

// What the fake reads of a request's headers: one header's value, and the tokens it carries — a
// sign-in's cookie, a bearer.
export class HeadersUtils {
  // A header as one string: its first value when it was sent several times; null when it was not.
  valueOf(headers: IncomingHttpHeaders, name: string): string | null {
    const value = headers[name.toLowerCase()];
    const first = Array.isArray(value) ? value[0] : value;
    return first === undefined || first === '' ? null : first;
  }

  // The fake's own URL as the request reached it: what a Runner is started with (--url).
  ownUrlOf(headers: IncomingHttpHeaders): string {
    return `http://${this.valueOf(headers, 'host') ?? '127.0.0.1'}`;
  }

  tokensOf(headers: IncomingHttpHeaders): PresentedTokens {
    return {
      cookie: this.cookieOf(this.valueOf(headers, 'cookie') ?? ''),
      bearer: BEARER.exec(this.valueOf(headers, 'authorization') ?? '')?.[1] ?? null,
    };
  }

  private cookieOf(header: string): string | null {
    const prefix = `${SIGN_IN_COOKIE}=`;
    const pair = header
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    const token = pair?.slice(prefix.length) ?? '';
    return token === '' ? null : token;
  }
}
