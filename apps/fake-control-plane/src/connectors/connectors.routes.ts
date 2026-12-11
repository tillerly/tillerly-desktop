import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import {
  createConnectorBodySchema,
  updateConnectorBodySchema,
} from '@tillerly/contracts/connectors/connectors.validators';
import {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '@tillerly/contracts/credentials/credentials.validators';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { CredentialsBuilders } from '../credentials/credentials.builders';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { ConnectorsBuilders } from './connectors.builders';
import { CONNECTOR_HAS_NO_CREDENTIAL, CONNECTOR_NOT_FOUND } from './connectors.constants';
import type { ConnectorsState } from './connectors.interface';

// Settings › Connectors (D153): the tenant's connectors, one added, changed, checked, deleted,
// and its credential saved, changed or removed — never shown, its last four characters only. Schema
// rules only: a connector a project uses is deleted all the same (D172).
export class ConnectorsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<ConnectorsState>,
    private readonly builders: ConnectorsBuilders,
    private readonly credentials: CredentialsBuilders,
    private readonly rows: RowsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/connectors',
        { caller: 'person' },
        (call) => this.stateOf(call).connectors,
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/connectors',
        { caller: 'person', body: createConnectorBodySchema },
        (call) => {
          const created = this.builders.created(this.world.nextId('connector'), call.body);
          const state = this.stateOf(call);
          state.connectors = state.connectors.concat(created);
          return created;
        },
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/connectors/:id',
        { caller: 'person', body: updateConnectorBodySchema },
        (call) => this.save(call, this.builders.updated(this.connectorOf(call), call.body)),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/connectors/:id',
        { caller: 'person' },
        (call) => {
          const state = this.stateOf(call);
          state.connectors = this.rows.removed(
            state.connectors,
            call.param('id'),
            CONNECTOR_NOT_FOUND,
          );
        },
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/connectors/:id/check',
        { caller: 'person' },
        (call) => this.save(call, this.builders.checked(this.connectorOf(call), this.world.now())),
      ),
      this.define.answered(
        'PUT /api/tenants/:tenantId/connectors/:id/credential',
        { caller: 'person', body: credentialInputBodySchema },
        (call) =>
          this.save(
            call,
            this.builders.withCredential(
              this.connectorOf(call),
              this.credentials.saved(this.world.nextId('credential'), call.body),
            ),
          ),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/connectors/:id/credential',
        { caller: 'person', body: credentialUpdateBodySchema },
        (call) => {
          const connector = this.connectorOf(call);
          const credential = connector.credential;
          if (credential === null) {
            throw new FakeRefusal(
              STATUS.notFound,
              CONNECTOR_HAS_NO_CREDENTIAL,
              `Connector ${connector.id} has no credential`,
            );
          }
          return this.save(
            call,
            this.builders.withCredential(
              connector,
              this.credentials.updated(credential, call.body),
            ),
          );
        },
      ),
      this.define.answered(
        'DELETE /api/tenants/:tenantId/connectors/:id/credential',
        { caller: 'person' },
        (call) => this.save(call, this.builders.withCredential(this.connectorOf(call), null)),
      ),
    ];
  }

  private stateOf(call: FakeCall<object, object>): ConnectorsState {
    return this.store.of(call.person().tenant.id);
  }

  private connectorOf(call: FakeCall<object, object>): ConnectorView {
    return this.rows.found(this.stateOf(call).connectors, call.param('id'), CONNECTOR_NOT_FOUND);
  }

  private save(call: FakeCall<object, object>, connector: ConnectorView): ConnectorView {
    const state = this.stateOf(call);
    state.connectors = this.rows.replaced(state.connectors, connector);
    return connector;
  }
}
