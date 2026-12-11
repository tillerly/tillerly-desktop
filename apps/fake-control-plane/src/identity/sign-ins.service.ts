import type { IncomingHttpHeaders } from 'node:http';
import { NOT_SIGNED_IN } from '@tillerly/contracts/members/members.constants';
import { signInClientHeadersSchema } from '@tillerly/contracts/sign-ins/sign-ins.validators';
import { DESKTOP_HEADERS } from '@tillerly/runner/protocol/desktop/desktop.constants';
import { HeadersUtils } from '../common/utils/headers.utils';
import { TokensUtils } from '../common/utils/tokens.utils';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { RequestUtils } from '../http/utils/request.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeUser } from '../world/world.interface';
import {
  SIGN_IN_COOKIE,
  SIGN_IN_COOKIE_MAX_AGE_S,
  SIGN_IN_REFUSED,
  TWO_IDENTITIES,
} from './identity.constants';
import type { FakeSignIn, PresentedTokens } from './identity.interface';
import type { SignInAnswers, SignInCall } from './identity.types';

// The sign-ins of the fake (D172): begun by any of the routes that begin one — the browser's with
// a cookie, Tillerly Desktop's main process with its token in a header and no cookie —, read back from
// the cookie or the bearer, never both on one request, ended by DELETE /api/sign-in. Kept in
// memory: a reset or a restart ends them all.
export class SignInsService {
  private readonly signIns = new Map<string, FakeSignIn>();
  // What a sign-in begun answers, by the kind its client's headers say: the browser's cookie, or
  // the desktop's token in its header and no cookie.
  private readonly answers: SignInAnswers = {
    browser: (token) => new Map([['Set-Cookie', this.cookieOf(token, SIGN_IN_COOKIE_MAX_AGE_S)]]),
    desktop: (token) => new Map([[DESKTOP_HEADERS.signInToken, token]]),
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly headers: HeadersUtils,
    private readonly tokens: TokensUtils,
    private readonly requests: RequestUtils,
  ) {}

  // POST /api/sign-in: the person of the email, if the password is theirs.
  userOfPassword(email: string, password: string): FakeUser {
    const user = this.world.userByEmail(email);
    if (user?.password !== password) {
      throw new FakeRefusal(STATUS.unauthenticated, SIGN_IN_REFUSED.code, SIGN_IN_REFUSED.message);
    }
    return user;
  }

  // A sign-in begun for a person, by one of the routes that begin one: its cookie or its token
  // set on the call's answer.
  beginOn(call: SignInCall, userId: string): void {
    for (const [name, value] of this.begin(userId, call.headers)) call.setAnswerHeader(name, value);
  }

  // DELETE /api/sign-in: the sign-in of the request ended, its cookie forgotten.
  endOn(call: SignInCall): void {
    for (const [name, value] of this.end(call.headers)) call.setAnswerHeader(name, value);
  }

  // The headers a sign-in begun answers with. Its client is read by the API's own schema: a
  // `Tillerly-Client` of another shape, or with no device named, is refused as the API refuses it.
  private begin(userId: string, headers: IncomingHttpHeaders): ReadonlyMap<string, string> {
    const client = this.requests.headers(signInClientHeadersSchema, headers);
    const token = this.tokens.issue();
    this.signIns.set(token, { userId, kind: client.kind, deviceName: client.deviceName });
    return this.answers[client.kind](token);
  }

  private end(headers: IncomingHttpHeaders): ReadonlyMap<string, string> {
    this.signIns.delete(this.tokenOf(this.headers.tokensOf(headers)));
    return new Map([['Set-Cookie', this.cookieOf('', 0)]]);
  }

  // Who signed in, by the cookie or the bearer the request carries.
  userOf(headers: IncomingHttpHeaders): FakeUser {
    const signIn = this.signIns.get(this.tokenOf(this.headers.tokensOf(headers)));
    const user = signIn === undefined ? undefined : this.world.userById(signIn.userId);
    if (user === undefined) {
      throw new FakeRefusal(STATUS.unauthenticated, NOT_SIGNED_IN, 'Not signed in');
    }
    return user;
  }

  reset(): void {
    this.signIns.clear();
  }

  private tokenOf({ cookie, bearer }: PresentedTokens): string {
    if (cookie !== null && bearer !== null) {
      throw new FakeRefusal(STATUS.rejected, TWO_IDENTITIES.code, TWO_IDENTITIES.message);
    }
    return cookie ?? bearer ?? '';
  }

  private cookieOf(value: string, maxAgeSeconds: number): string {
    return [
      `${SIGN_IN_COOKIE}=${value}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      `Max-Age=${maxAgeSeconds}`,
    ].join('; ');
  }
}
