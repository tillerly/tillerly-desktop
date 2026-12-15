import { NotFoundError, RejectedError } from '../../common/domain-error';

// The local secret is not in the keychain (D185): the API's service makes it at its first start, and the
// application reads it only once the API answers — an item removed by hand since.
export class LocalSecretMissing extends NotFoundError {
  readonly code = 'LOCAL_SECRET_MISSING';
  constructor() {
    super('The local secret is not in the keychain: start Tillerly again, its API makes it');
  }
}

// The local sign-in was not answered a token: refused by this machine's API (a secret that is not
// its own, the auth failures' limit), or another answer. Its status only: never the secret.
export class LocalSignInRefused extends RejectedError {
  readonly code = 'LOCAL_SIGN_IN_REFUSED';
  constructor(status: number, refused: string | null) {
    super(`This machine's API did not sign you in: it answered ${status} ${refused ?? ''}`.trim());
  }
}

// Show the copy, of a start that failed before any copy was taken (a first start, PostgreSQL's).
export class NoCopyKept extends NotFoundError {
  readonly code = 'NO_COPY_KEPT';
  constructor() {
    super('No copy was kept: the start failed before one was taken');
  }
}

// What the person asked of a start that did not fail (Try again, Show the copy): nothing to do.
export class StartNotFailed extends RejectedError {
  readonly code = 'START_NOT_FAILED';
  constructor(asked: string) {
    super(`${asked}: this machine's API did not fail to start`);
  }
}

// The local secret asked to go where it may not (D185): the control plane is no longer
// this machine's API — a later start named another —, or its URL is not the loopback's.
export class NotThisMachine extends RejectedError {
  readonly code = 'NOT_THIS_MACHINE';
  constructor() {
    super("The local secret goes to this machine's API only, on 127.0.0.1");
  }
}
