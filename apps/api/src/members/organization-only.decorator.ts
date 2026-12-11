import { SetMetadata } from '@nestjs/common';
import { ORGANIZATION_ONLY } from './members.constants';

// A route of an organization's people — its teams, its members, its invitations, a member's
// deactivation, Reassign —, which a person's own tenant has not: the member guard refuses it
// there, 403 NOT_AN_ORGANIZATION.
export const OrganizationOnly = () => SetMetadata(ORGANIZATION_ONLY, true);
