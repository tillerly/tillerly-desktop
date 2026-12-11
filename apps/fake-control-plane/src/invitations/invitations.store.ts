import { DAY_MS } from '@tillerly/contracts/common/common.constants';
import { INVITATION_TTL_MS } from '@tillerly/contracts/invitations/invitations.constants';
import type { AcmeWorld } from '../world/acme-world';
import { ACME_TEAM, ACME_TENANT, COLLEAGUE, EXAMPLE_PERSON } from '../world/world.constants';
import {
  EXAMPLE_ACCEPT_TOKEN,
  EXAMPLE_INVITATION_IDS,
  EXAMPLE_INVITEES,
  EXAMPLE_JOIN_TOKEN,
  EXAMPLE_REVOKE_TOKEN,
} from './invitations.constants';
import type { FakeInvitation } from './invitations.interface';

// The open invitations of every organization, by their link's token too: a lookup, a join and an
// accept come before the tenant is known. Forgotten by a reset of the world, the example's open again.
export class InvitationsStore {
  private invitations: FakeInvitation[] = [];

  constructor(private readonly world: AcmeWorld) {
    world.onReset(() => this.reset());
    this.reset();
  }

  ofTenant(tenantId: string): FakeInvitation[] {
    return this.invitations.filter((invitation) => invitation.tenantId === tenantId);
  }

  byId(tenantId: string, id: string): FakeInvitation | undefined {
    return this.ofTenant(tenantId).find((invitation) => invitation.id === id);
  }

  byToken(token: string): FakeInvitation | undefined {
    return this.invitations.find((invitation) => invitation.token === token);
  }

  add(invitation: FakeInvitation): void {
    this.invitations = this.invitations.concat(invitation);
  }

  // An invitation revoked, accepted or used to join: no longer open.
  close(id: string): void {
    this.invitations = this.invitations.filter((invitation) => invitation.id !== id);
  }

  private reset(): void {
    const createdAt = this.world.isoAgo(DAY_MS);
    const expiresAt = this.world.isoAgo(DAY_MS - INVITATION_TTL_MS);
    this.invitations = [
      {
        id: EXAMPLE_INVITATION_IDS.join,
        tenantId: ACME_TENANT.id,
        token: EXAMPLE_JOIN_TOKEN,
        email: EXAMPLE_INVITEES.join,
        organizationRole: 'member',
        team: { id: ACME_TEAM.id, role: 'member' },
        invitedBy: EXAMPLE_PERSON.id,
        expiresAt,
        createdAt,
      },
      {
        id: EXAMPLE_INVITATION_IDS.accept,
        tenantId: ACME_TENANT.id,
        token: EXAMPLE_ACCEPT_TOKEN,
        email: EXAMPLE_INVITEES.accept,
        organizationRole: 'member',
        team: null,
        invitedBy: null,
        expiresAt,
        createdAt,
      },
      {
        id: EXAMPLE_INVITATION_IDS.revoke,
        tenantId: ACME_TENANT.id,
        token: EXAMPLE_REVOKE_TOKEN,
        email: EXAMPLE_INVITEES.revoke,
        organizationRole: 'admin',
        team: null,
        invitedBy: COLLEAGUE.id,
        expiresAt,
        createdAt,
      },
    ];
  }
}
