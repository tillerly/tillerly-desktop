import { JOIN_PATH } from '@tillerly/contracts/invitations/invitations.constants';
import type {
  InvitationOfferView,
  InvitationView,
} from '@tillerly/contracts/invitations/invitations.types';
import { FAKE_DASHBOARD_URL } from '../people/people.constants';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeInvitation } from './invitations.interface';

// The views of an invitation, every field written: as Settings › Teams lists it, what its link offers
// before a sign-in, and its link.
export class InvitationsBuilders {
  constructor(private readonly world: AcmeWorld) {}

  invitationOf(invitation: FakeInvitation): InvitationView {
    return {
      id: invitation.id,
      email: invitation.email,
      organizationRole: invitation.organizationRole,
      team: this.teamOf(invitation),
      invitedBy: this.inviterOf(invitation),
      expiresAt: invitation.expiresAt,
      createdAt: invitation.createdAt,
    };
  }

  offerOf(invitation: FakeInvitation): InvitationOfferView {
    const team = this.teamOf(invitation);
    return {
      organizationName: this.world.tenant(invitation.tenantId).name ?? '',
      organizationRole: invitation.organizationRole,
      teamName: team?.name ?? null,
      teamRole: team?.role ?? null,
      email: invitation.email,
      hasAccount: this.world.userByEmail(invitation.email) !== undefined,
    };
  }

  // The page an invitation's link opens, its token after the # (D43).
  urlOf(invitation: FakeInvitation): string {
    return `${FAKE_DASHBOARD_URL}${JOIN_PATH}#${invitation.token}`;
  }

  private teamOf(invitation: FakeInvitation): InvitationView['team'] {
    const invited = invitation.team;
    const team = invited === null ? undefined : this.world.teamOf(invitation.tenantId, invited.id);
    return invited === null || team === undefined
      ? null
      : { id: team.id, name: team.name, role: invited.role };
  }

  private inviterOf(invitation: FakeInvitation): InvitationView['invitedBy'] {
    const user = this.world.userById(invitation.invitedBy ?? '');
    return user === undefined ? null : { id: user.id, name: user.name, email: user.email };
  }
}
