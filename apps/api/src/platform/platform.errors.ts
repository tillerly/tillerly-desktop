import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
} from '../common/domain-error';

// A request to the platform API whose bearer is not the platform's token (D114): counted against its
// address as a rejected token (D97).
export class PlatformTokenRejected extends UnauthenticatedError {
  readonly code = 'PLATFORM_TOKEN_REQUIRED';

  constructor() {
    super("Only a super admin can call /api/platform, with the platform's token.");
  }
}

// A super admin is a user of their own: an email that has an account already is refused.
export class SuperAdminEmailTaken extends ConflictError {
  readonly code = 'SUPER_ADMIN_EMAIL_TAKEN';

  constructor() {
    super(
      'A person with this email has an account already: a super admin has an email of their own.',
    );
  }
}

export class SuperAdminNotFound extends NotFoundError {
  readonly code = 'SUPER_ADMIN_NOT_FOUND';

  constructor(id: string) {
    super(`No super admin ${id}.`);
  }
}

// Someone signed in who is no super admin, on the control panel's routes (D116).
export class NotASuperAdmin extends ForbiddenError {
  readonly code = 'NOT_A_SUPER_ADMIN';

  constructor() {
    super('Only a super admin opens the control panel.');
  }
}
