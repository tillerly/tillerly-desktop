import type { MeView } from '@tillerly/contracts/members/members.types';

// Who is asking, in the control panel's tests, typed by the contract. Imported by the tests only.
//
// Ada, a member of Acme: the panel is not hers, and sends her to the dashboard.
export const meView: MeView = {
  user: { id: 'user-ada', name: 'Ada', email: 'ada@acme.com' },
  superAdmin: false,
  member: {
    id: 'member-ada',
    organization: { id: 'org-acme', name: 'Acme', role: 'admin' },
    teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
  },
  // Her own tenant and Acme's.
  tenants: [
    { id: 'tenant-ada', memberId: 'member-ada-personal', kind: 'personal', name: null, role: null },
    { id: 'org-acme', memberId: 'member-ada', kind: 'organization', name: 'Acme', role: 'admin' },
  ],
  // Online, as every person of a hosted service (D185).
  entitlements: ['online'],
};

// A super admin (D116): Rhea, who runs the platform and is never a member.
export const superAdminView: MeView = {
  user: { id: 'user-rhea', name: 'Rhea', email: 'rhea@platform.acme.example' },
  superAdmin: true,
  member: null,
  // A super admin has no tenant, and uses the platform's routes only.
  tenants: [],
  entitlements: [],
};
