import { teamBodySchema, teamMemberBodySchema } from '@tillerly/contracts/teams/teams.validators';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { OrganizationUtils } from '../people/utils/organization.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeTeam } from '../world/world.interface';
import { TEAM_ID_PREFIX, TEAM_MEMBER_NOT_FOUND } from './teams.constants';
import type { SeatsUtils } from './utils/seats.utils';
import type { TeamsBuilders } from './teams.builders';

// An organization's teams and who is in each (D50): every route an organization's. A team made, renamed
// or a member added shows at the next read; no name is refused for being taken, no admin rule asked
// (schema rules only, D172).
export class TeamsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly builders: TeamsBuilders,
    private readonly organizations: OrganizationUtils,
    private readonly seats: SeatsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/teams', { caller: 'person' }, (call) =>
        this.world.teamsOf(this.tenantOf(call)).map((team) => this.builders.teamOf(team)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/teams',
        { caller: 'person', body: teamBodySchema },
        (call) =>
          this.saved({
            id: this.world.nextId(TEAM_ID_PREFIX),
            tenantId: this.tenantOf(call),
            name: call.body.name,
            members: [],
          }),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/teams/:id',
        { caller: 'person', body: teamBodySchema },
        (call) => {
          const team = this.teamOf(call);
          return this.saved({
            id: team.id,
            tenantId: team.tenantId,
            name: call.body.name,
            members: team.members,
          });
        },
      ),
      this.define.answered(
        'PUT /api/tenants/:tenantId/teams/:id/members/:memberId',
        { caller: 'person', body: teamMemberBodySchema },
        (call) => {
          const team = this.teamOf(call);
          const member = this.organizations.member(team.tenantId, call.param('memberId'));
          return this.saved(this.seats.seated(team, member.id, call.body.role));
        },
      ),
      this.define.answered(
        'DELETE /api/tenants/:tenantId/teams/:id/members/:memberId',
        { caller: 'person' },
        (call) => {
          const team = this.teamOf(call);
          const memberId = call.param('memberId');
          if (!this.seats.isSeated(team, memberId)) {
            throw new FakeRefusal(
              STATUS.notFound,
              TEAM_MEMBER_NOT_FOUND,
              `Member ${memberId} is not in this team.`,
            );
          }
          return this.saved(this.seats.unseated(team, memberId));
        },
      ),
    ];
  }

  private tenantOf(call: FakeCall<object, object>): string {
    return this.organizations.tenantIdOf(call.person());
  }

  private teamOf(call: FakeCall<object, object>): FakeTeam {
    return this.organizations.team(this.tenantOf(call), call.param('id'));
  }

  private saved(team: FakeTeam): TeamView {
    this.world.saveTeam(team);
    return this.builders.teamOf(team);
  }
}
