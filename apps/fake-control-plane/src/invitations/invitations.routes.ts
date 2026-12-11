import type { AcceptedInvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { INVITATION_TTL_MS } from '@tillerly/contracts/invitations/invitations.constants';
import {
  acceptInvitationBodySchema,
  createInvitationBodySchema,
  joinInvitationBodySchema,
  lookupInvitationBodySchema,
} from '@tillerly/contracts/invitations/invitations.validators';
import type { TokensUtils } from '../common/utils/tokens.utils';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { SignInsService } from '../identity/sign-ins.service';
import type { OrganizationUtils } from '../people/utils/organization.utils';
import { DEFAULT_TEAM_ROLE } from '../teams/teams.constants';
import type { SeatsUtils } from '../teams/utils/seats.utils';
import type { AcmeWorld } from '../world/acme-world';
import { MEMBER_ID_PREFIX, USER_ID_PREFIX } from '../world/world.constants';
import type { FakeTeam } from '../world/world.interface';
import type { InvitationsBuilders } from './invitations.builders';
import {
  INVITATION_ID_PREFIX,
  INVITATION_NOT_FOUND,
  INVITATION_NOT_OPEN,
} from './invitations.constants';
import type { FakeInvitation } from './invitations.interface';
import type { InvitationsStore } from './invitations.store';

// An organization's invitations (D37, D42, D43, D115): made, listed, their link copied, revoked — an
// organization's routes —; and, by the link's token, what one offers, joined with a password by a person
// with no account (a sign-in begun), accepted by a person signed in. Accepting or joining makes the
// member and their seat in the invitation's team. No rule of the domain: an email already a member or
// invited, an invitation for another email, are not refused (D172).
export class InvitationsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly invitations: InvitationsStore,
    private readonly builders: InvitationsBuilders,
    private readonly organizations: OrganizationUtils,
    private readonly signIns: SignInsService,
    private readonly tokens: TokensUtils,
    private readonly seats: SeatsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/invitations', { caller: 'person' }, (call) =>
        this.invitations
          .ofTenant(this.tenantOf(call))
          .map((invitation) => this.builders.invitationOf(invitation)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/invitations',
        { caller: 'person', body: createInvitationBodySchema },
        (call) => {
          const person = this.organizations.inOrganization(call.person());
          const team = this.namedTeamOf(person.tenant.id, call.body.teamId);
          const invitation: FakeInvitation = {
            id: this.world.nextId(INVITATION_ID_PREFIX),
            tenantId: person.tenant.id,
            token: this.tokens.issue(),
            email: call.body.email,
            organizationRole: call.body.organizationRole,
            team:
              team === null ? null : { id: team.id, role: call.body.teamRole ?? DEFAULT_TEAM_ROLE },
            invitedBy: person.user.id,
            expiresAt: new Date(Date.now() + INVITATION_TTL_MS).toISOString(),
            createdAt: this.world.now(),
          };
          this.invitations.add(invitation);
          return {
            invitation: this.builders.invitationOf(invitation),
            url: this.builders.urlOf(invitation),
          };
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/invitations/:id/link',
        { caller: 'person' },
        (call) => ({
          url: this.builders.urlOf(this.invitationOf(call)),
        }),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/invitations/:id',
        { caller: 'person' },
        (call) => this.invitations.close(this.invitationOf(call).id),
      ),
      this.define.answered(
        'POST /api/invitations/lookup',
        { caller: 'anyone', body: lookupInvitationBodySchema, status: STATUS.ok },
        (call) => this.builders.offerOf(this.openOf(call.body.token)),
      ),
      this.define.answered(
        'POST /api/invitations/join',
        { caller: 'anyone', body: joinInvitationBodySchema, status: STATUS.ok },
        (call) => {
          const invitation = this.openOf(call.body.token);
          const userId = this.world.nextId(USER_ID_PREFIX);
          this.world.addUser({
            id: userId,
            name: call.body.name,
            email: invitation.email,
            password: call.body.password,
          });
          const accepted = this.accepted(invitation, userId);
          this.signIns.beginOn(call, userId);
          return accepted;
        },
      ),
      this.define.answered(
        'POST /api/invitations/accept',
        { caller: 'person', body: acceptInvitationBodySchema, status: STATUS.ok },
        (call) => this.accepted(this.openOf(call.body.token), call.person().user.id),
      ),
    ];
  }

  // The invitation closed, its person a member of its organization — unless they are one already —
  // and seated in its team.
  private accepted(invitation: FakeInvitation, userId: string): AcceptedInvitationView {
    this.invitations.close(invitation.id);
    const member = this.world.memberOf(userId, invitation.tenantId) ?? {
      id: this.world.nextId(MEMBER_ID_PREFIX),
      userId,
      tenantId: invitation.tenantId,
      role: invitation.organizationRole,
    };
    this.world.saveMember(member);
    const invited = invitation.team;
    if (invited !== null) {
      const team = this.organizations.team(invitation.tenantId, invited.id);
      this.world.saveTeam(this.seats.seated(team, member.id, invited.role));
    }
    return { organizationId: invitation.tenantId, teamId: invited?.id ?? null };
  }

  private tenantOf(call: FakeCall<object, object>): string {
    return this.organizations.tenantIdOf(call.person());
  }

  private invitationOf(call: FakeCall<object, object>): FakeInvitation {
    const id = call.param('id');
    const invitation = this.invitations.byId(this.tenantOf(call), id);
    if (invitation === undefined) {
      throw new FakeRefusal(
        STATUS.notFound,
        INVITATION_NOT_FOUND,
        'No such invitation: it may have been accepted, revoked or never made.',
      );
    }
    return invitation;
  }

  private openOf(token: string): FakeInvitation {
    const invitation = this.invitations.byToken(token);
    if (invitation === undefined) {
      throw new FakeRefusal(STATUS.rejected, INVITATION_NOT_OPEN.code, INVITATION_NOT_OPEN.message);
    }
    return invitation;
  }

  // The team an invitation names, if any, in its organization: none named, none; one it has not, refused.
  private namedTeamOf(tenantId: string, teamId: string | undefined): FakeTeam | null {
    return teamId === undefined ? null : this.organizations.team(tenantId, teamId);
  }
}
