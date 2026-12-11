import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';

// The stored secret does not decrypt to a credential: written by another key or by hand.
export class CredentialUnreadable extends ConflictError {
  readonly code = 'CREDENTIAL_UNREADABLE';

  constructor(label: string) {
    super(`The stored secret of ${label} cannot be read: save the credential again`);
  }
}

export class CredentialNotFound extends NotFoundError {
  readonly code = 'CREDENTIAL_NOT_FOUND';

  constructor(id: string) {
    super(`Credential ${id} not found`);
  }
}

// A key pair saved with one of its keys missing.
export class KeyPairNeedsBothKeys extends RejectedError {
  readonly code = 'KEY_PAIR_NEEDS_BOTH_KEYS';

  constructor() {
    super('A key pair needs both its API key and its application key');
  }
}

export class TokenRequired extends RejectedError {
  readonly code = 'TOKEN_REQUIRED';

  constructor() {
    super('The token is required');
  }
}

export class BasicNeedsUsername extends RejectedError {
  readonly code = 'BASIC_NEEDS_USERNAME';

  constructor() {
    super('Basic auth needs the account email as username');
  }
}
