import type { OneTimeCodePurpose } from './one-time-codes.types';

// What a registration's code carries beside it (D174): the person's name and their password's hash,
// never the password. A password reset's carries nothing.
export interface RegistrationDetails {
  name: string;
  passwordHash: string;
}

// A code asked: what it is for, the email it is sent to, and a registration's details (null for a
// reset).
export interface IssueOneTimeCode {
  purpose: OneTimeCodePurpose;
  email: string;
  details: RegistrationDetails | null;
}

// A code as it is kept: its HMAC, never the code; one per purpose and email.
export interface NewOneTimeCode {
  purpose: OneTimeCodePurpose;
  email: string;
  details: RegistrationDetails | null;
  codeHash: string;
  expiresAt: Date;
}

// A code open and under its tries, a try just counted against it.
export interface OpenOneTimeCode {
  id: string;
  purpose: OneTimeCodePurpose;
  email: string;
  details: RegistrationDetails | null;
}

// A code typed back: what it is for, the email and the code; and what else the flow asks of it to be
// right — a registration's password typed again —, counted as a wrong try when it does not hold.
export interface UseOneTimeCode {
  purpose: OneTimeCodePurpose;
  email: string;
  code: string;
  rightWhen: (open: OpenOneTimeCode) => Promise<boolean>;
}
