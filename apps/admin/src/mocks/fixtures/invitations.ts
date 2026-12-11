import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';

// The invitations of the tests, typed by the contract. Imported by the tests only.

export const ezraInvitation: InvitationView = {
  id: 'inv-ezra',
  email: 'ezra@acme.com',
  organizationRole: 'member',
  team: { id: 'team-dev', name: 'Development', role: 'member' },
  invitedBy: { id: 'user-ada', name: 'Ada', email: 'ada@acme.com' },
  expiresAt: '2026-10-16T10:00:00.000Z',
  createdAt: '2026-10-09T10:00:00.000Z',
};

// One the platform made, by a super admin, for an email: no inviter (D114).
export const platformInvitationFor = (email: string): InvitationView => ({
  id: 'inv-hank',
  email,
  organizationRole: 'admin',
  team: null,
  invitedBy: null,
  expiresAt: '2026-10-16T10:00:00.000Z',
  createdAt: '2026-10-09T10:00:00.000Z',
});

export const hankInvitation: InvitationView = platformInvitationFor('hank@acme.com');
