import type { TenantRef } from '../tenancy/tenancy.interface';
import type { OrganizationCount } from '../organizations/organizations.interface';
import type {
  InvitationOfferRecord,
  InvitationRecord,
  NewInvitation,
  SealedInvitation,
} from './invitations.interface';
import type { InvitationView } from './invitations.types';

// The invitations (D37): one open per organization and email (invitations_one_open_per_email), a
// team of the invitation's organization (a trigger), a team role exactly with a team (a CHECK).
export abstract class InvitationRepository {
  // The invitation written, an expired one for its email closed first; null when the organization
  // has an open one for this email already.
  abstract create(invitation: NewInvitation, at: Date): Promise<InvitationView | null>;

  // The organization's invitations neither accepted, revoked nor expired at `at`, newest first.
  abstract listOpen(tenant: TenantRef, at: Date): Promise<InvitationView[]>;

  // The invitations of every organization open at `at`, counted by organization (D114).
  abstract countOpenByOrganization(at: Date): Promise<OrganizationCount[]>;

  // The open one of an email in the organization: the one that refused another (ALREADY_INVITED).
  abstract findOpenOfEmail(
    tenant: TenantRef,
    email: string,
    at: Date,
  ): Promise<InvitationView | null>;

  // One of them, with its sealed token; null for one of another organization or no longer open.
  abstract findOpenSealed(
    tenant: TenantRef,
    id: string,
    at: Date,
  ): Promise<SealedInvitation | null>;

  // Revokes it while it is open; the number of invitations revoked.
  abstract revoke(tenant: TenantRef, id: string, at: Date): Promise<number>;

  // The invitation a token names, whatever its organization: the token is the capability.
  abstract findByTokenHash(hash: string): Promise<InvitationRecord | null>;

  // The same, with the names of the organization and the team it offers (D115).
  abstract findOfferByTokenHash(hash: string): Promise<InvitationOfferRecord | null>;

  // Marks it accepted while it is open; the number of invitations accepted (0: accepted, revoked or
  // expired meanwhile). Joins the transaction open in the call (Transactions).
  abstract markAccepted(id: string, at: Date): Promise<number>;
}
