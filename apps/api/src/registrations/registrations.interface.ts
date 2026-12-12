import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { VerifiedRegistrationView } from './registrations.types';

// What a registration's right code made: the user, and their own tenant.
export interface MadeRegistration {
  userId: string;
  owner: OwnerRef;
}

// A registration verified: its view, and the sign-in its cookie carries.
export interface VerifiedRegistration {
  view: VerifiedRegistrationView;
  signIn: IssuedSignIn;
}
