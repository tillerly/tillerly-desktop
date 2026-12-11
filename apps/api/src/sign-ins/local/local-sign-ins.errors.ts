import { ConflictError, NotFoundError, UnauthenticatedError } from '../../common/domain-error';
import { LOCAL_SECRET_REFUSED, LOCAL_SIGN_IN_NOT_FOUND } from './local-sign-ins.constants';

// POST /api/sign-ins/local on a hosted API, which has no local secret: no such route there.
export class LocalSignInNotFound extends NotFoundError {
  readonly code = LOCAL_SIGN_IN_NOT_FOUND;

  constructor() {
    super('This API signs nobody in without a password.');
  }
}

// A local secret that is not this machine's: counted as a wrong password is, by address.
export class LocalSecretRefused extends UnauthenticatedError {
  readonly code = LOCAL_SECRET_REFUSED;

  constructor() {
    super("The local secret is not this machine's.");
  }
}

// The person of this machine could not be made: a user has their email already, and holds no `local`.
export class LocalPersonTaken extends ConflictError {
  readonly code = 'LOCAL_PERSON_TAKEN';

  constructor() {
    super("A user already has the email of this machine's person.");
  }
}
