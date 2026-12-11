import { memberRoleBodySchema } from '@tillerly/contracts/members/members.validators';
import { PASSWORD_PATH } from '@tillerly/contracts/password-links/password-links.constants';
import type { TokensUtils } from '../common/utils/tokens.utils';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { PasswordsStore } from '../passwords/passwords.store';
import type { TenantStore } from '../world/tenant.store';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeMember } from '../world/world.interface';
import { FAKE_DASHBOARD_URL } from './people.constants';
import type { PeopleBuilders } from './people.builders';
import type { PeopleState } from './people.interface';
import type { OrganizationUtils } from './utils/organization.utils';

// Who is asking (D52), and an organization's members (D50): their list, what each is doing,
// their role, their deactivation and a password link made for one. Every route but /api/me is an
// organization's (@OrganizationOnly()): a person's own tenant is refused NOT_AN_ORGANIZATION. No rule of
// the domain: the last admin may lose their role, a member with live work may be deactivated (D172).
export class PeopleRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly builders: PeopleBuilders,
    private readonly organizations: OrganizationUtils,
    private readonly people: TenantStore<PeopleState>,
    private readonly passwords: PasswordsStore,
    private readonly tokens: TokensUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/me', { caller: 'person' }, (call) =>
        this.builders.meOf(call.person().user),
      ),
      this.define.answered('GET /api/tenants/:tenantId/members', { caller: 'person' }, (call) => {
        const tenantId = this.organizations.tenantIdOf(call.person());
        return this.builders.membersOf(tenantId, this.people.of(tenantId));
      }),
      this.define.answered(
        'GET /api/tenants/:tenantId/members/activity',
        { caller: 'person' },
        (call) => this.builders.activityOf(this.organizations.tenantIdOf(call.person())),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/members/:id/role',
        { caller: 'person', body: memberRoleBodySchema },
        (call) => {
          const member = this.memberOf(call);
          const changed: FakeMember = {
            id: member.id,
            userId: member.userId,
            tenantId: member.tenantId,
            role: call.body.role,
          };
          this.world.saveMember(changed);
          return this.builders.memberOf(changed, this.people.of(changed.tenantId));
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/members/:id/deactivation',
        { caller: 'person' },
        (call) => this.builders.deactivationOf(this.memberOf(call)),
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/members/:id/deactivate',
        { caller: 'person' },
        (call) => {
          const member = this.memberOf(call);
          this.people.of(member.tenantId).deactivated.add(member.id);
        },
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/members/:id/password-link',
        { caller: 'person' },
        (call) => {
          const token = this.tokens.issue();
          this.passwords.openLink(token, this.memberOf(call).userId);
          return { url: `${FAKE_DASHBOARD_URL}${PASSWORD_PATH}#${token}` };
        },
      ),
    ];
  }

  // The member the route names, of the organization the request acts in.
  private memberOf(call: FakeCall<object, object>): FakeMember {
    return this.organizations.member(
      this.organizations.tenantIdOf(call.person()),
      call.param('id'),
    );
  }
}
