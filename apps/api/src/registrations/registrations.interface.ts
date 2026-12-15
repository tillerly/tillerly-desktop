import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import type { VerifiedRegistrationView } from './registrations.types';

// A registration verified: its view, and the sign-in its cookie carries.
export interface VerifiedRegistration {
  view: VerifiedRegistrationView;
  signIn: IssuedSignIn;
}
