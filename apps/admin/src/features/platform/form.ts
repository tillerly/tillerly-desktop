import type { PlatformInvitationBody } from '@tillerly/contracts/invitations/platform-invitations.types';
import { platformInvitationBodySchema } from '@tillerly/contracts/invitations/platform-invitations.validators';
import type { OrganizationRole } from '@tillerly/contracts/members/members.types';
import type { CreateOrganizationBody } from '@tillerly/contracts/organizations/organizations.types';
import {
  createOrganizationBodySchema,
  organizationNameSchema,
} from '@tillerly/contracts/organizations/organizations.validators';
import type { PlatformPersonView } from '@tillerly/contracts/platform/platform.types';
import { maxLengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';
import { isAdminStillThere } from './registry';

// What the control panel's forms send, each accepted by the contract's own request schema first:
// New organization's name, and an invitation into an organization; and what each field says when
// the schema refuses it.
//
// What New organization sends: its name, accepted by the contract's own request schema first.
export const parseOrganizationName = (name: string): FormResult<CreateOrganizationBody> =>
  parseWith(createOrganizationBodySchema, { name });

export const NAME_ISSUES: Record<'name', FieldIssue> = {
  name: { key: 'platform:invalid.name', values: maxLengthOf(organizationNameSchema) },
};

// What the panel's Invite sends (D114): an email and a role in the organization, never a team — its
// admins make the teams (D50).
export interface PlatformInvitationValues {
  email: string;
  organizationRole: OrganizationRole;
}

// The values with what changed, every field written.
export const platformInvitationValuesOf = (
  values: PlatformInvitationValues,
  change: Partial<PlatformInvitationValues>,
): PlatformInvitationValues => ({
  email: change.email ?? values.email,
  organizationRole: change.organizationRole ?? values.organizationRole,
});

// A new invitation: as the organization's admin while it has none still there — its first admin is
// what a new organization waits for —, as a member otherwise.
export const newPlatformInvitationOf = (
  people: readonly PlatformPersonView[],
): PlatformInvitationValues => ({
  email: '',
  organizationRole: people.some(isAdminStillThere) ? 'member' : 'admin',
});

export const parsePlatformInvitation = (
  values: PlatformInvitationValues,
): FormResult<PlatformInvitationBody> => parseWith(platformInvitationBodySchema, values);

export const INVITATION_ISSUES: Record<'email', FieldIssue> = {
  email: { key: 'platform:invalid.email' },
};
