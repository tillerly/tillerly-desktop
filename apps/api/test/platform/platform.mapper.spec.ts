import { describe, expect, test } from 'vitest';
import { PlatformMapper } from '../../src/platform/platform.mapper';
import type { InvitationView } from '../../src/invitations/invitations.types';

// What the platform answers of the organizations (D35, D114): a summary counts each organization's
// own admins, members, teams and open invitations, none for a family with no row of it; a registry
// keeps each person's role and state, each team's size and the invitations as they are.
const mapper = new PlatformMapper();
const acme = { id: 'org-acme', name: 'Acme', createdAt: '2026-10-28T10:00:00.000Z' };
const labs = { id: 'org-acme-labs', name: 'Acme Labs', createdAt: '2026-10-28T11:00:00.000Z' };

describe('PlatformMapper.toSummary (D114)', () => {
  test("Given each family's counts, when an organization is summed up, then it has its own admins, members, teams and open invitations", () => {
    const counts = {
      roles: [
        { organizationId: acme.id, role: 'admin' as const, count: 2 },
        { organizationId: acme.id, role: 'member' as const, count: 5 },
        { organizationId: labs.id, role: 'admin' as const, count: 1 },
      ],
      teams: [{ organizationId: acme.id, count: 3 }],
      invitations: [
        { organizationId: labs.id, count: 4 },
        { organizationId: acme.id, count: 1 },
      ],
    };

    expect(mapper.toSummary(acme, counts)).toEqual({
      ...acme,
      admins: 2,
      members: 5,
      teams: 3,
      openInvitations: 1,
    });
    expect(mapper.toSummary(labs, counts)).toEqual({
      ...labs,
      admins: 1,
      members: 0,
      teams: 0,
      openInvitations: 4,
    });
  });
});

describe('PlatformMapper.toRegistry (D35, D114)', () => {
  test("Given an organization's members, teams and invitations, when its registry is made, then it holds each person's role and state, each team's size, and the invitations as they are", () => {
    const invitation: InvitationView = {
      id: 'inv-1',
      email: 'ada@acme.example',
      organizationRole: 'admin',
      team: null,
      invitedBy: null,
      expiresAt: '2026-11-04T10:00:00.000Z',
      createdAt: '2026-10-28T10:00:00.000Z',
    };

    const registry = mapper.toRegistry({
      organization: acme,
      members: [
        {
          id: 'm-1',
          name: 'Ada',
          email: 'ada@acme.example',
          role: 'admin',
          deactivated: false,
          teams: [{ id: 't-1', name: 'Payments', role: 'admin' }],
        },
        {
          id: 'm-2',
          name: 'Bea',
          email: 'bea@acme.example',
          role: 'member',
          deactivated: true,
          teams: [],
        },
      ],
      teams: [
        {
          id: 't-1',
          name: 'Payments',
          members: [{ memberId: 'm-1', name: 'Ada', email: 'ada@acme.example', role: 'admin' }],
        },
      ],
      invitations: [invitation],
    });

    expect(registry).toEqual({
      ...acme,
      people: [
        { id: 'm-1', name: 'Ada', email: 'ada@acme.example', role: 'admin', deactivated: false },
        { id: 'm-2', name: 'Bea', email: 'bea@acme.example', role: 'member', deactivated: true },
      ],
      teams: [{ id: 't-1', name: 'Payments', members: 1 }],
      invitations: [invitation],
    });
  });
});
