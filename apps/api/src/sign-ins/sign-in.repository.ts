import type { LiveSignIn, NewSignIn } from './sign-ins.interface';
import type { SignInKind } from './sign-ins.types';

// The sign-ins (D115, D175): one per browser or Tillerly Desktop a person signed in from, by its
// token's hash (sign_ins).
export abstract class SignInRepository {
  abstract create(signIn: NewSignIn): Promise<void>;

  // The sign-in of this kind of a token's hash while it runs at `at`; null for an ended one, one of
  // the other kind, or none: a browser's token is no bearer, a desktop's no cookie.
  abstract findLive(kind: SignInKind, tokenHash: string, at: Date): Promise<LiveSignIn | null>;

  // Its last use written as `at`, when it was written more than a minute before.
  abstract touch(id: string, at: Date): Promise<void>;

  // The sign-in of a token's hash ended: signing out.
  abstract end(tokenHash: string): Promise<void>;

  // The person's sign-ins that ended at `at` deleted: what a browser left behind.
  abstract deleteEnded(userId: string, at: Date): Promise<void>;

  // Every sign-in of the person ended: their password set from a link, their deactivation. Joins the
  // transaction open in the call (Transactions).
  abstract endAllOf(userId: string): Promise<void>;

  // Every sign-in of the person ended but the one of this token's hash: their password changed from
  // the browser they keep. Joins the transaction open in the call.
  abstract endOthersOf(userId: string, keptTokenHash: string): Promise<void>;
}
