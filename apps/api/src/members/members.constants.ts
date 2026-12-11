import { organizationRoleSchema } from './members.validators';

// The metadata of a route whose caller proves itself with a token of its own (the Runner, an agent):
// the member guard leaves it alone.
export const SIGNED_IN_BY_TOKEN = 'members:signed-in-by-token';

// The refusal of a request signed in as nobody (NotSignedIn): the dashboard, told it, opens the sign-in
// (D115).
export const NOT_SIGNED_IN = 'NOT_SIGNED_IN';

// The metadata of a route of the dashboard that admits more than a member of a team (AccessLevel).
export const ACCESS_LEVEL = 'members:access-level';

// The metadata of a route of an organization's people, which a personal tenant has not.
export const ORGANIZATION_ONLY = 'members:organization-only';

// The refusal of a route of an organization's people in a person's own tenant (NotAnOrganization).
export const NOT_AN_ORGANIZATION = 'NOT_AN_ORGANIZATION';

// The message of the trigger that keeps an admin in every organization (D38).
export const ORGANIZATION_WITHOUT_ADMIN = 'ORGANIZATION_WITHOUT_ADMIN';

// The message of the trigger that keeps a super admin out of every organization (D116).
export const SUPER_ADMIN_NOT_A_MEMBER = 'SUPER_ADMIN_NOT_A_MEMBER';

// The partial unique index that keeps a person in one organization until a person can belong to several (D62).
export const ONE_ORGANIZATION_PER_PERSON = 'members_one_organization_per_person';

// A member of an organization has a role, held by members_role_in_an_organization: a read of
// an organization's member finding none is a bug, never a person's.
export const MEMBER_WITHOUT_ROLE =
  'A member of an organization was read without its role or its organization';

// The roles of an organization, in the order a form offers them: the closed list the dashboard reads.
export const ORGANIZATION_ROLES = organizationRoleSchema.options;
