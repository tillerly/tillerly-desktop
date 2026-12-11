import {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
  policyRefusalsQuerySchema,
} from '@tillerly/contracts/policies/policies.validators';
import type { RowsUtils } from '../common/utils/rows.utils';
import { CONNECTOR_NOT_FOUND } from '../connectors/connectors.constants';
import type { ConnectorsState } from '../connectors/connectors.interface';
import type { ConnectorLookup } from '../connectors/connectors.types';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { PoliciesBuilders } from './policies.builders';
import { COMMAND_SECRET_NOT_FOUND, POLICY_RULE_NOT_FOUND } from './policies.constants';
import type { PoliciesState } from './policies.interface';

// Policies (D153, D155): the member's rules and command secrets, a rule or a secret added or removed,
// a connector's tools, what an agent's sessions were refused. Schema rules only: a command of the
// programs never let out of the sandbox is taken all the same (D172).
export class PoliciesRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<PoliciesState>,
    private readonly connectors: TenantStore<ConnectorsState>,
    private readonly builders: PoliciesBuilders,
    private readonly rows: RowsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/policies', { caller: 'person' }, (call) =>
        this.builders.view(this.stateOf(call)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/policies/rules',
        { caller: 'person', body: addPolicyRuleBodySchema },
        (call) => {
          const rule = this.builders.rule(
            this.world.nextId('rule'),
            call.body,
            this.connectorLookup(call),
          );
          const state = this.stateOf(call);
          state.rules = state.rules.concat(rule);
          return rule;
        },
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/policies/rules/:id',
        { caller: 'person' },
        (call) => {
          const state = this.stateOf(call);
          state.rules = this.rows.removed(state.rules, call.param('id'), POLICY_RULE_NOT_FOUND);
        },
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/policies/command-secrets',
        { caller: 'person', body: addCommandSecretBodySchema },
        (call) => {
          const secret = this.builders.commandSecret(
            this.world.nextId('command-secret'),
            call.body,
          );
          const state = this.stateOf(call);
          state.commandSecrets = state.commandSecrets.concat(secret);
          return secret;
        },
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/policies/command-secrets/:id',
        { caller: 'person' },
        (call) => {
          const state = this.stateOf(call);
          state.commandSecrets = this.rows.removed(
            state.commandSecrets,
            call.param('id'),
            COMMAND_SECRET_NOT_FOUND,
          );
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/policies/connectors/:id/tools',
        { caller: 'person' },
        (call) => this.builders.connectorTools(this.connectorLookup(call)(call.param('id'))),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/policies/refusals',
        { caller: 'person', query: policyRefusalsQuerySchema },
        (call) => this.builders.refusalsOf(call.query.agent),
      ),
    ];
  }

  private stateOf(call: FakeCall<object, object>): PoliciesState {
    return this.store.of(call.person().tenant.id);
  }

  private connectorLookup(call: FakeCall<object, object>): ConnectorLookup {
    const connectors = this.connectors.of(call.person().tenant.id).connectors;
    return (id) => this.rows.found(connectors, id, CONNECTOR_NOT_FOUND);
  }
}
