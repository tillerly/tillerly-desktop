import { RejectedError } from '../common/domain-error';
import { REGISTRATION_CODE_REFUSED } from './registrations.constants';

export class RegistrationCodeRefused extends RejectedError {
  readonly code = REGISTRATION_CODE_REFUSED;

  constructor() {
    super('This code is not right, or no longer valid: ask for a new one.');
  }
}
