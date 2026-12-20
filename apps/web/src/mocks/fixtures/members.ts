import type {
  OrganizationRole,
  MeView,
  MeTenantView,
  MemberTeamView,
  MemberView,
} from '@tillerly/contracts/members/members.types';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

// The members of the tests, typed by the contract. Imported by the tests only.

// The members of the dashboard's tests, typed by the contract: Ada and Bea as owners, who is asking
// — a member of Acme, a person on their own machine (D185), a super admin —, the organization's
// members and a deactivated one.
//
// Ada, as the owner of a piece of work: the member meView() is. Bea, a colleague.
export const ADA: OwnerView = { id: 'member-ada', name: 'Ada' };
export const BEA: OwnerView = { id: 'member-bea', name: 'Bea' };

export const DEVELOPMENT: MemberTeamView = { id: 'team-dev', name: 'Development', role: 'admin' };

// Ada's own tenant (D174): no name, no role; her member there, which owns her own work (D69).
export const ADA_PERSONAL_MEMBER = 'member-ada-personal';
const ADA_PERSONAL: MeTenantView = {
  id: 'tenant-ada',
  memberId: ADA_PERSONAL_MEMBER,
  kind: 'personal',
  name: null,
  role: null,
};

// Who is asking: Ada, a member of Acme with the role and the teams given; null member, a person of
// no organization.
export const meView = ({
  role = 'admin',
  teams = [DEVELOPMENT],
  member = true,
}: { role?: OrganizationRole; teams?: MemberTeamView[]; member?: boolean } = {}): MeView => ({
  user: { id: 'user-ada', name: 'Ada', email: 'ada@acme.com' },
  superAdmin: false,
  member: member
    ? { id: ADA.id, organization: { id: 'org-acme', name: 'Acme', role }, teams }
    : null,
  // Her own tenant, and Acme's when she is a member of it.
  tenants: member
    ? [ADA_PERSONAL, { id: 'org-acme', memberId: ADA.id, kind: 'organization', name: 'Acme', role }]
    : [ADA_PERSONAL],
  // Online, as every person of a hosted service (D185).
  entitlements: ['online'],
});

// Who is asking on a person's machine (D185): its system's user, in their own tenant alone,
// holding `local` — none of the phase 2's entries is theirs.
export const localMeView: MeView = {
  user: { id: 'user-ada', name: 'ada', email: 'ada@localhost' },
  superAdmin: false,
  member: null,
  tenants: [ADA_PERSONAL],
  entitlements: ['local'],
};

// Who is asking, a super admin (D116): Rhea, who runs the platform and is never a member.
export const superAdminView: MeView = {
  user: { id: 'user-rhea', name: 'Rhea', email: 'rhea@platform.acme.example' },
  superAdmin: true,
  member: null,
  // A super admin has no tenant (D174), and uses the platform's routes only.
  tenants: [],
  entitlements: [],
};

export const memberViews: MemberView[] = [
  {
    id: ADA.id,
    name: 'Ada',
    email: 'ada@acme.com',
    role: 'admin',
    deactivated: false,
    teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
  },
  {
    id: 'member-bea',
    name: 'Bea',
    email: 'bea@acme.com',
    role: 'member',
    deactivated: false,
    teams: [{ id: 'team-dev', name: 'Development', role: 'member' }],
  },
  {
    id: 'member-cleo',
    name: 'Cleo',
    email: 'cleo@acme.com',
    role: 'member',
    deactivated: false,
    teams: [],
  },
];

// A member an admin deactivated (D74): last, in no team.
export const deactivatedMember: MemberView = {
  id: 'member-dan',
  name: 'Dan',
  email: 'dan@acme.com',
  role: 'member',
  deactivated: true,
  teams: [],
};
