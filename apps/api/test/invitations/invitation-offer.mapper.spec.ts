import { describe, expect, test } from 'vitest';
import { InvitationMapper } from '../../src/invitations/invitation.mapper';

// What an invitation's link offers before signing in (D115), on the mapper: the record names the
// organization and the team, none for an invitation into the organization only; the offer answers
// only what the person may read — no id, no dates — and whether the email has an account.
const mapper = new InvitationMapper();
const AT = new Date('2026-10-28T10:00:00Z');

const row = {
  id: 'inv-1',
  organizationId: 'org-acme',
  email: 'ezra@acme.com',
  organizationRole: 'member' as const,
  teamId: 'team-payments',
  teamRole: 'admin' as const,
  expiresAt: AT,
  acceptedAt: null,
  revokedAt: null,
  organization: { name: 'Acme' },
  team: { name: 'Payments' },
};

describe("InvitationMapper: what a link's invitation offers (D115)", () => {
  test('Given an invitation into a team, when it is read by its token, then the record names the organization and the team', () => {
    expect(mapper.toOfferRecord(row)).toEqual({
      id: 'inv-1',
      organizationId: 'org-acme',
      email: 'ezra@acme.com',
      organizationRole: 'member',
      teamId: 'team-payments',
      teamRole: 'admin',
      expiresAt: AT,
      acceptedAt: null,
      revokedAt: null,
      organizationName: 'Acme',
      teamName: 'Payments',
    });
  });

  test('Given an invitation into the organization only, when it is read, then it names no team', () => {
    expect(
      mapper.toOfferRecord({ ...row, teamId: null, teamRole: null, team: null }),
    ).toMatchObject({ teamName: null, teamRole: null });
  });

  test('Given a record, when it is offered, then only what the person may read is answered: no id, no dates, whether the email has an account', () => {
    expect(mapper.toOffer(mapper.toOfferRecord(row), true)).toEqual({
      organizationName: 'Acme',
      organizationRole: 'member',
      teamName: 'Payments',
      teamRole: 'admin',
      email: 'ezra@acme.com',
      hasAccount: true,
    });
  });
});
