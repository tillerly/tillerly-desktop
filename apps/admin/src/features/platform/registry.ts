import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import type { PlatformPersonView } from '@tillerly/contracts/platform/platform.types';

// What the control panel may do in an organization's registry, from what it read of it: whether an
// admin is still there, whom a super admin makes a password link for, and who made an open
// invitation.
//
// An organization's admin still there (not deactivated): with none, Invite asks for one first.
export const isAdminStillThere = ({ role, deactivated }: PlatformPersonView): boolean =>
  role === 'admin' && !deactivated;

// Whom a super admin makes a password link for: anyone of the organization still there, an
// admin or a member. The API refuses one deactivated (PASSWORD_LINK_FOR_DEACTIVATED).
export const mayMakePasswordLink = ({ deactivated }: PlatformPersonView): boolean => !deactivated;

// Who made an open invitation, as the panel tells them apart: the platform (no inviter, D114), whose
// link a super admin copies and which they revoke, or a member of the organization, whose the
// organization's admins handle.
export type InvitationMaker = 'platform' | 'member';

export const invitationMakerOf = ({ invitedBy }: InvitationView): InvitationMaker =>
  invitedBy === null ? 'platform' : 'member';
