import { ConflictError, RejectedError } from '../common/domain-error';

export class AccountExists extends ConflictError {
  readonly code = 'ACCOUNT_EXISTS';

  constructor() {
    super('You already have an account with this email: sign in, then join.');
  }
}

export class PasswordIsEmail extends RejectedError {
  readonly code = 'PASSWORD_IS_EMAIL';

  constructor() {
    super('Choose a password that is not your email.');
  }
}
