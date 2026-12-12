import { RejectedError } from '../common/domain-error';
import { PASSWORD_RESET_CODE_REFUSED, REGISTRATION_CODE_REFUSED } from './one-time-codes.constants';

export class RegistrationCodeRefused extends RejectedError {
  readonly code = REGISTRATION_CODE_REFUSED;

  constructor() {
    super('This code is not right, or no longer valid: ask for a new one.');
  }
}

export class PasswordResetCodeRefused extends RejectedError {
  readonly code = PASSWORD_RESET_CODE_REFUSED;

  constructor() {
    super('This code is not right, or no longer valid: ask for a new one.');
  }
}
