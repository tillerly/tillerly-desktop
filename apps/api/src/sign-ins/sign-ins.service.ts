import { Inject, Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import { SecretTokenUtils } from '../common/utils/secret-token.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { NotSignedIn } from '../members/members.errors';
import { Transactions } from '../prisma/transactions';
import { AuthFailuresService } from '../rate-limit/auth-failures.service';
import { FAILURE_KINDS } from '../rate-limit/rate-limit.constants';
import { ClientAddressUtils } from '../rate-limit/utils/client-address.utils';
import type { IdentityRequest, SignedInUser } from '../tenancy/tenancy.interface';
import { UsersService } from '../users/users.service';
import { SignInRepository } from './sign-in.repository';
import type { GuardedKey } from '../rate-limit/rate-limit.interface';
import {
  BROWSER_SIGN_IN,
  FAILURE_STRICTNESS,
  SIGN_IN_HASH_ENCODING,
  SIGN_IN_LIVES,
} from './sign-ins.constants';
import { CurrentPasswordWrong, DesktopSignInRefused, SignInRefused } from './sign-ins.errors';
import type { IssuedSignIn, SignInCredential, SignInLife } from './sign-ins.interface';
import type { ChangePasswordBody, SignInBody, SignInClient, SignInKind } from './sign-ins.types';
import { SignInCredentialUtils } from './utils/sign-in-credential.utils';
import { SignInUseUtils } from './utils/sign-in-use.utils';

// A person's sign-ins (D115, D175): begun with an email and a password, by joining from an invitation's
// link, by a registration's or a password reset's code or a password link — in a browser, or from
// Tillerly Desktop's main process —; told by the cookie or the bearer each request carries (the
// identity port's PasswordIdentity asks); ended by signing out, or by themselves after their kind's
// time unused and at their end (SIGN_IN_LIVES: a browser's 7 and 30 days, a desktop's 30 and 90); all
// of a person's by a password set from a link or a reset's code, or by their deactivation, the others
// by a change of password. Only a token's HMAC with TILLERLY_TOKEN_KEY is kept, as every secret the
// API checks (D95).
@Injectable()
export class SignInsService {
  constructor(
    private readonly signIns: SignInRepository,
    private readonly users: UsersService,
    private readonly failures: AuthFailuresService,
    private readonly clients: ClientAddressUtils,
    private readonly tokens: SecretTokenUtils,
    private readonly credentials: SignInCredentialUtils,
    private readonly uses: SignInUseUtils,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // The email and the password: a wrong pair counts against the address and the email (D97), and
  // past the limit of either every attempt is refused, the right one too, until its window ends. A
  // super admin is refused a desktop sign-in only once their password was right, so that the refusal
  // tells nobody whose email is a super admin's.
  async signIn(
    { email, password }: SignInBody,
    address: string,
    client: SignInClient,
  ): Promise<IssuedSignIn> {
    const userId = await this.failures.guarding(
      await this.passwordKeysOf(email, address),
      async () =>
        assertFound(await this.users.userWithPassword(email, password), () => new SignInRefused()),
    );
    return this.begin(userId, client);
  }

  // A signed-in person changes their password: the current one checked and counted as a
  // sign-in's, the new one not their email, hashed before the unit of work; then set, and every other
  // sign-in of theirs ended — the browser they changed it from stays signed in.
  async changePassword(
    { userId }: SignedInUser,
    request: IdentityRequest,
    { current, password }: ChangePasswordBody,
    address: string,
  ): Promise<void> {
    const email = assertFound(await this.users.emailOf(userId), () => new NotSignedIn());
    await this.failures.guarding(await this.passwordKeysOf(email, address), async () =>
      assertFound(
        await this.users.userWithPassword(email, current),
        () => new CurrentPasswordWrong(),
      ),
    );
    assertNoRefusal(this.users.passwordRefusalOf(email, password));
    const passwordHash = await this.users.hashOf(password);
    const kept = this.hashOf(this.credentialOf(request)?.token ?? '');
    await this.transactions.run(async () => {
      await this.users.setPasswordHash(userId, passwordHash);
      await this.signIns.endOthersOf(userId, kept);
    });
  }

  // Every sign-in of the person ended: their deactivation. Joins the transaction open in the call.
  async endAllOf(userId: string): Promise<void> {
    await this.signIns.endAllOf(userId);
  }

  // A password set from a link or a reset's code (D189): the hash set, and every sign-in of the person
  // ended, a new one begun after it by the caller. A change of password from the menu keeps its own
  // sign-in instead (changePassword). Joins the transaction open in the call.
  async setPasswordEndingAll(userId: string, passwordHash: string): Promise<void> {
    await this.users.setPasswordHash(userId, passwordHash);
    await this.signIns.endAllOf(userId);
  }

  // A sign-in of the user, from now, as long as its kind's and their kind's lasts: its token
  // once, for the browser's cookie or Tillerly Desktop's header. A pair with no life — a super admin on
  // Tillerly Desktop — is refused. What the person's ended sign-ins left behind goes first.
  async begin(userId: string, client: SignInClient): Promise<IssuedSignIn> {
    const { maxMs } = await this.lifeOf(userId, client.kind);
    const at = new Date();
    const token = this.tokens.newSecret();
    await this.signIns.deleteEnded(userId, at);
    await this.signIns.create({
      userId,
      tokenHash: this.hashOf(token),
      client,
      at,
      expiresAt: new Date(at.getTime() + maxMs),
    });
    return { token, maxAgeMs: maxMs, client };
  }

  // Refused before a route acts on a person who could not then be signed in from this client: a super
  // admin's password link used from Tillerly Desktop sets no password.
  async assertMayBegin(userId: string, client: SignInClient): Promise<void> {
    await this.lifeOf(userId, client.kind);
  }

  // The user a request is signed in as — by the cookie of a browser's sign-in or the bearer of a
  // desktop one, one only —; NOT_SIGNED_IN without one, or for an ended one. Its use is written,
  // at most once a minute, so that its idle time counts from the last: within the minute the request
  // sends no write (D122).
  async userOf(request: IdentityRequest): Promise<SignedInUser> {
    const credential = assertFound(this.credentialOf(request), () => new NotSignedIn());
    const at = new Date();
    const live = assertFound(
      await this.signIns.findLive(credential.kind, this.hashOf(credential.token), at),
      () => new NotSignedIn(),
    );
    for (const due of this.uses.dueOf(live, at)) {
      await this.signIns.touch(due.id, at);
    }
    return { userId: live.userId };
  }

  // The sign-in the request presents ended; one that names none ends nothing. Its kind, for the
  // answer: a browser's cookie is cleared (none presented: a browser's).
  async signOut(request: IdentityRequest): Promise<SignInKind> {
    const credential = this.credentialOf(request);
    await this.signIns.end(this.hashOf(credential?.token ?? ''));
    return credential?.kind ?? BROWSER_SIGN_IN.kind;
  }

  // What a password's check is counted under: the address it came from, and the email it names —
  // a super admin's stricter.
  private async passwordKeysOf(email: string, address: string): Promise<GuardedKey[]> {
    return [
      {
        key: this.clients.failureKeyOfAddress(address, FAILURE_KINDS.password),
        strictness: 'standard',
      },
      {
        key: this.clients.failureKeyOfAccount(email, FAILURE_KINDS.password),
        strictness: FAILURE_STRICTNESS[await this.users.kindOfEmail(email)],
      },
    ];
  }

  private credentialOf(request: IdentityRequest): SignInCredential | null {
    return this.credentials.credentialOf(request, this.config.signInCookie);
  }

  private async lifeOf(userId: string, kind: SignInKind): Promise<SignInLife> {
    const user = await this.users.kindOf(userId);
    return assertFound(
      SIGN_IN_LIVES.find((life) => life.kind === kind && life.user === user) ?? null,
      () => new DesktopSignInRefused(),
    );
  }

  private hashOf(token: string): string {
    return this.tokens.hashOf(token, this.config.tokenKey, SIGN_IN_HASH_ENCODING);
  }
}
