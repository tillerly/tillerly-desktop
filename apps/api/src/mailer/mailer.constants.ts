import { MINUTE_MS } from '../common/common.constants';
import { ONE_TIME_CODE_TTL_MS } from '../one-time-codes/one-time-codes.constants';

// Where a code goes in a mail's text.
export const CODE_PLACEHOLDER = '{code}';

// How long a code works, as a mail says it.
const CODE_VALIDITY = `${ONE_TIME_CODE_TTL_MS / MINUTE_MS} minutes`;

// What every mail ends with: a mail nobody asked for is ignored, and changes nothing.
const NOT_ASKED = 'If you did not ask for it, ignore this email.';

// The service's emails, in English plain text: their subject and their text, a code where
// CODE_PLACEHOLDER is. A mail says what to type, never a link to follow. A reset for an email with no
// account, or a super admin's, sends nothing.
export const MAILS = {
  registrationCode: {
    subject: 'Your Tillerly code',
    text: `Your code is ${CODE_PLACEHOLDER}. Type it in Tillerly to finish creating your account; it works for ${CODE_VALIDITY}.\n\n${NOT_ASKED}`,
  },
  accountExists: {
    subject: 'You already have a Tillerly account',
    text: `Someone asked to create a Tillerly account with this email, which already has one. Sign in with it; if you forgot your password, ask for a new one from the sign-in page.\n\n${NOT_ASKED}`,
  },
  passwordResetCode: {
    subject: 'Your Tillerly code to choose a new password',
    text: `Your code is ${CODE_PLACEHOLDER}. Type it in Tillerly to choose a new password; it works for ${CODE_VALIDITY}.\n\n${NOT_ASKED} Your password stays as it is.`,
  },
} as const;
