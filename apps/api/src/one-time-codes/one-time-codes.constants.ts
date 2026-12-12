import { MINUTE_MS } from '../common/common.constants';
import type { SecretHashEncoding } from '../common/common.types';

// A code of six digits sent by email (D189): a registration's, a password reset's.
export const ONE_TIME_CODE_DIGITS = 6;

// What a code's HMAC is kept as.
export const ONE_TIME_CODE_HASH_ENCODING: SecretHashEncoding = 'hex';

// How long a code is valid.
export const ONE_TIME_CODE_TTL_MS = 15 * MINUTE_MS;

// How many codes a registration or a reset takes, each counted before it is checked, in one statement
// that locks its row, so that codes typed at once count each other: a fifth wrong one leaves it spent,
// deleted at once, and the person asks again.
export const ONE_TIME_CODE_TRIES = 5;

// The refusal of a registration's code wrong, expired, of no registration, or typed a fifth time: one
// answer for all, so that it says nothing of an email.
export const REGISTRATION_CODE_REFUSED = 'REGISTRATION_CODE_REFUSED';

// The refusal of a password reset's code wrong, expired, of no reset, or typed a fifth time: one answer
// for all.
export const PASSWORD_RESET_CODE_REFUSED = 'PASSWORD_RESET_CODE_REFUSED';
