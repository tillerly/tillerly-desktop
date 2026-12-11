import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import type { RegistrationBody, VerifiedRegistrationView } from './registrations.types';

// A registration as it waits for its code: the password's hash, never the password; the code's
// HMAC, never the code.
export interface NewRegistration {
  email: string;
  name: string;
  passwordHash: string;
  codeHash: string;
  expiresAt: Date;
}

// A registration open and under its tries, a code just counted against it.
export interface OpenRegistration {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
}

// A registration asked, as its work after the answer reads it: what its email is sent.
export interface RegistrationAsked {
  body: RegistrationBody;
  at: Date;
}

// A registration verified: its view, and the sign-in its cookie carries.
export interface VerifiedRegistration {
  view: VerifiedRegistrationView;
  signIn: IssuedSignIn;
}
