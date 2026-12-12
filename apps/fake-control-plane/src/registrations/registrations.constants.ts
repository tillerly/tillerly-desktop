import { REGISTRATION_CODE_REFUSED } from '@tillerly/contracts/one-time-codes/one-time-codes.constants';

// A code wrong, of no registration, or of an email that has an account already (RegistrationCodeRefused,
// 400): one answer for all, as the API's.
export const REGISTRATION_REFUSED = {
  code: REGISTRATION_CODE_REFUSED,
  message: 'This code is not right, or no longer valid: ask for a new one.',
} as const;

// The prefix of the id of the person's own tenant a registration verified makes (its user and member
// take the world's, USER_ID_PREFIX and MEMBER_ID_PREFIX).
export const TENANT_ID_PREFIX = 'tenant';
