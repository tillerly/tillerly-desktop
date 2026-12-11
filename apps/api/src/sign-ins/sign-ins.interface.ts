import type { UserKind } from '../users/users.types';
import type { SignInClient, SignInKind } from './sign-ins.types';

// A sign-in begun (D115): its token — once, never kept —, for the browser's cookie or Tillerly
// Desktop's header, and how long it lasts.
export interface IssuedSignIn {
  token: string;
  maxAgeMs: number;
  client: SignInClient;
}

// A sign-in written: whose, by its token's hash, where it was begun and on which machine (a
// desktop's), from when, until when at most.
export interface NewSignIn {
  userId: string;
  tokenHash: string;
  client: SignInClient;
  at: Date;
  expiresAt: Date;
}

// A sign-in still running: neither unused for its kind's time nor past its end.
export interface LiveSignIn {
  id: string;
  userId: string;
  // Its last use written: again once a minute has passed (SignInUseUtils).
  lastUsedAt: Date;
}

// How long a sign-in of a kind, of a kind of user, lasts: after it was last used, and after it began
// at most. A pair with no row has no sign-in (a super admin on Tillerly Desktop).
export interface SignInLife {
  kind: SignInKind;
  user: UserKind;
  idleMs: number;
  maxMs: number;
}

// The sign-in a request presents: a browser's token in its cookie, Tillerly Desktop's as a
// bearer — each looked up among the sign-ins of its own kind.
export interface SignInCredential {
  kind: SignInKind;
  token: string;
}
