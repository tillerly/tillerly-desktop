import type { CurrentMember, Invitee } from '../members/members.interface';
import type { OrganizationRole } from '../members/members.types';
import type { TeamRole } from '../teams/teams.types';
import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import type {
  CreateInvitationBody,
  AcceptedInvitationView,
  InvitationView,
} from './invitations.types';
import type { PlatformInvitationBody } from './platform-invitations.types';

// A person who joined (D115): where the invitation put them, and the sign-in they begin with.
export interface JoinedInvitation {
  accepted: AcceptedInvitationView;
  signIn: IssuedSignIn;
}

// What an invitation is checked by when it is accepted.
export interface InvitationRecord {
  id: string;
  organizationId: string;
  email: string;
  organizationRole: OrganizationRole;
  teamId: string | null;
  teamRole: TeamRole | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
}

// An invitation read by its link's token, with the names of what it offers.
export interface InvitationOfferRecord extends InvitationRecord {
  organizationName: string;
  teamName: string | null;
}

// An open invitation with its sealed token, read for its link only.
export interface SealedInvitation {
  view: InvitationView;
  tokenEncrypted: string;
}

// An invitation before its token and expiry are given: whom, into what, and who invites — null for
// the platform (D114). Its organization is the inviter's tenant, of the same id.
export interface InvitationDraft {
  organizationId: string;
  email: string;
  organizationRole: OrganizationRole;
  teamId: string | null;
  teamRole: TeamRole | null;
  invitedById: string | null;
}

export interface NewInvitation extends InvitationDraft {
  tokenHash: string;
  tokenEncrypted: string;
  expiresAt: Date;
}

// A token issued for an invitation: what its link carries, and what is stored of it.
export interface IssuedToken {
  token: string;
  hash: string;
}

// What the rules of an invitation are checked against (D37, D42).
export interface InviteFacts {
  inviter: CurrentMember;
  body: CreateInvitationBody;
  teamOfOrganization: boolean;
  invitee: Invitee | null;
}

// What an invitation the platform makes is checked against (D114): no team, no inviter's rights.
export interface PlatformInviteFacts {
  body: PlatformInvitationBody;
  invitee: Invitee | null;
}

// Whether an invitation is open at `at`: neither accepted, revoked nor expired.
export interface OpenFacts {
  invitation: InvitationRecord;
  at: Date;
}

export interface AcceptFacts {
  invitation: InvitationRecord;
  email: string | null;
  at: Date;
  // The organization the person is a member of already; null for none.
  organizationId: string | null;
}
