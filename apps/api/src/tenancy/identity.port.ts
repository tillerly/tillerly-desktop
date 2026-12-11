import type { IdentityRequest, SignedInUser } from './tenancy.interface';

// Who is asking (D13): the adapter tells the user a request is signed in as; their member, if they
// are one, is the members' to say. A sign-in with an email and a password is the first adapter
// (PasswordIdentity, D115), in every environment; an identity provider (OIDC) would be another.
export abstract class Identity {
  // The user a request is signed in as; refuses NOT_SIGNED_IN.
  abstract currentUser(request: IdentityRequest): Promise<SignedInUser>;
}
