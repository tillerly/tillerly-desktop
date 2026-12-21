import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';

export class ConnectorNotFound extends NotFoundError {
  readonly code = 'CONNECTOR_NOT_FOUND';

  constructor(id: string) {
    super(`Connector ${id} not found`);
  }
}

export class ConnectorKeyTaken extends ConflictError {
  readonly code = 'CONNECTOR_KEY_TAKEN';

  constructor(key: string) {
    super(`A connector with the key ${key} already exists`);
  }
}

export class ApiConnectorNeedsCredential extends RejectedError {
  readonly code = 'API_CONNECTOR_NEEDS_CREDENTIAL';

  constructor(name: string) {
    super(`${name} is called by this service, so it needs a stored credential`);
  }
}

export class BuiltInAuthenticationFixed extends RejectedError {
  readonly code = 'BUILT_IN_AUTHENTICATION_FIXED';

  constructor(name: string) {
    super(`The authentication of ${name} cannot change`);
  }
}

export class BuiltInNotDeletable extends RejectedError {
  readonly code = 'BUILT_IN_NOT_DELETABLE';

  constructor(name: string) {
    super(`${name} is built in: it cannot be deleted`);
  }
}

export class ConnectorInUse extends RejectedError {
  readonly code = 'CONNECTOR_IN_USE';

  constructor(name: string, projects: readonly string[]) {
    super(
      `${name} is used by ${projects.join(', ') || 'a project'}: choose another connector for them on Settings › Projects first`,
    );
  }
}

// A token the vendor refused, tried before it was stored (D223): the one stored before, if any, stays.
export class CredentialRefusedNotSaved extends RejectedError {
  readonly code = 'CREDENTIAL_REFUSED_NOT_SAVED';

  constructor(name: string, reason: string) {
    super(`${name} refused this token, so it was not saved and nothing changed: ${reason}`);
  }
}

// A connector moved to another address while a token was tested on the one before (D222, D223).
export class ConnectorMovedWhileTested extends ConflictError {
  readonly code = 'CONNECTOR_MOVED_WHILE_TESTED';

  constructor(name: string) {
    super(
      `${name} moved to another address while its token was tested: nothing was saved, test it again`,
    );
  }
}

export class ConnectorHasNoCredential extends NotFoundError {
  readonly code = 'CONNECTOR_HAS_NO_CREDENTIAL';

  constructor(name: string) {
    super(`${name} has no credential`);
  }
}

// A vendor's API could not be read: no credential, refused, not reachable. The status, when the
// vendor answered, tells a refused credential from the rest (the port's refusedStatuses): what a
// connection test reads of any adapter's failure.
export abstract class VendorError extends RejectedError {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}
