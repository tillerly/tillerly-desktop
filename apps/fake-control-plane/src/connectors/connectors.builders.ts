import type { RowsUtils } from '../common/utils/rows.utils';
import type {
  ConnectorView,
  CreateConnectorBody,
  UpdateConnectorBody,
} from '@tillerly/contracts/connectors/connectors.types';
import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { CredentialsBuilders } from '../credentials/credentials.builders';
import { EXAMPLE_HINT } from '../credentials/credentials.constants';
import { ACME_PROJECTS } from '../projects/projects.constants';
import type { TenantSeed } from '../world/world.interface';
import { ADDED_CONNECTOR_SHAPES, EXAMPLE_CONNECTORS } from './connectors.constants';
import type { ConnectorsState, ExampleConnector } from './connectors.interface';

// The views of the connectors, every field written: the example's built-in ones, one a person adds,
// one changed, its credential saved or removed, one checked.
export class ConnectorsBuilders {
  // A built-in connector's credential by the kind of the tenant: set in Acme, none in a person's
  // own.
  private readonly credentials: Record<
    TenantKind,
    (connector: ExampleConnector) => CredentialSummary | null
  > = {
    organization: (connector) =>
      this.credentialsOf.example({
        id: `credential-${connector.key}`,
        label: connector.credentialLabel,
        username: connector.credentialUsername,
        hint: EXAMPLE_HINT,
      }),
    personal: () => null,
  };

  // The projects of the example that use a built-in connector, by the kind of the tenant.
  private readonly users: Record<TenantKind, (connector: ExampleConnector) => string[]> = {
    organization: (connector) =>
      connector.tracker === null ? [] : ACME_PROJECTS.map((project) => project.name),
    personal: () => [],
  };

  constructor(
    private readonly credentialsOf: CredentialsBuilders,
    private readonly rows: RowsUtils,
  ) {}

  stateOf(seed: TenantSeed): ConnectorsState {
    return {
      connectors: EXAMPLE_CONNECTORS.map((connector) => this.example(seed.tenant.kind, connector)),
    };
  }

  // POST /api/tenants/:tenantId/connectors: a site of a tracker when it names one, else an MCP
  // server; no credential.
  created(id: string, body: CreateConnectorBody): ConnectorView {
    const tracker = body.tracker ?? null;
    const shape = ADDED_CONNECTOR_SHAPES[tracker === null ? 'mcp' : 'api'];
    return {
      id,
      key: body.key,
      name: body.name,
      description: body.description,
      kind: shape.kind,
      authMode: 'credential',
      authScheme: body.authScheme,
      url: body.url,
      harnessServerName: null,
      tracker,
      roles: shape.roles,
      siteUrl: this.siteUrlOf(tracker, body.url),
      builtIn: false,
      status: 'unknown',
      statusMessage: null,
      checkedAt: null,
      serverName: body.key,
      credential: null,
      usedBy: [],
      guidance: { credentialHelp: null, harnessHelp: null, apiUrlExample: null, ticketsKey: null },
      group: shape.group,
    };
  }

  // PATCH /api/tenants/:tenantId/connectors/:id: each field given replaces its own, each left out
  // is kept.
  updated(connector: ConnectorView, body: UpdateConnectorBody): ConnectorView {
    const url = this.rows.patched(body.url, connector.url);
    return this.withCredential(
      {
        id: connector.id,
        key: connector.key,
        name: body.name ?? connector.name,
        description: body.description ?? connector.description,
        kind: connector.kind,
        authMode: body.authMode ?? connector.authMode,
        authScheme: body.authScheme ?? connector.authScheme,
        url,
        harnessServerName: this.rows.patched(body.harnessServerName, connector.harnessServerName),
        tracker: connector.tracker,
        roles: connector.roles,
        siteUrl: this.siteUrlOf(connector.tracker, url),
        builtIn: connector.builtIn,
        status: connector.status,
        statusMessage: connector.statusMessage,
        checkedAt: connector.checkedAt,
        serverName: connector.serverName,
        credential: connector.credential,
        usedBy: connector.usedBy,
        guidance: connector.guidance,
        group: connector.group,
      },
      connector.credential,
    );
  }

  // POST /api/tenants/:tenantId/connectors/:id/check: it answers, and so does its credential.
  checked(connector: ConnectorView, at: string): ConnectorView {
    const checked = this.withCredential(
      connector,
      connector.credential === null ? null : this.credentialsOf.checked(connector.credential),
    );
    return {
      id: checked.id,
      key: checked.key,
      name: checked.name,
      description: checked.description,
      kind: checked.kind,
      authMode: checked.authMode,
      authScheme: checked.authScheme,
      url: checked.url,
      harnessServerName: checked.harnessServerName,
      tracker: checked.tracker,
      roles: checked.roles,
      siteUrl: checked.siteUrl,
      builtIn: checked.builtIn,
      status: 'ok',
      statusMessage: null,
      checkedAt: at,
      serverName: checked.serverName,
      credential: checked.credential,
      usedBy: checked.usedBy,
      guidance: checked.guidance,
      group: checked.group,
    };
  }

  // The connector with its credential set, changed or removed.
  withCredential(connector: ConnectorView, credential: CredentialSummary | null): ConnectorView {
    return {
      id: connector.id,
      key: connector.key,
      name: connector.name,
      description: connector.description,
      kind: connector.kind,
      authMode: connector.authMode,
      authScheme: connector.authScheme,
      url: connector.url,
      harnessServerName: connector.harnessServerName,
      tracker: connector.tracker,
      roles: connector.roles,
      siteUrl: connector.siteUrl,
      builtIn: connector.builtIn,
      status: connector.status,
      statusMessage: connector.statusMessage,
      checkedAt: connector.checkedAt,
      serverName: connector.serverName,
      credential,
      usedBy: connector.usedBy,
      guidance: connector.guidance,
      group: connector.group,
    };
  }

  private example(kind: TenantKind, connector: ExampleConnector): ConnectorView {
    const credential = this.credentials[kind](connector);
    return {
      id: connector.id,
      key: connector.key,
      name: connector.name,
      description: connector.description,
      kind: 'api',
      authMode: 'credential',
      authScheme: 'bearer',
      url: connector.url,
      harnessServerName: null,
      tracker: connector.tracker,
      roles: connector.roles,
      siteUrl: this.siteUrlOf(connector.tracker, connector.url),
      builtIn: true,
      status: credential === null ? 'unknown' : 'ok',
      statusMessage: null,
      checkedAt: null,
      serverName: connector.key,
      credential,
      usedBy: this.users[kind](connector),
      guidance: {
        credentialHelp: connector.credentialHelp,
        harnessHelp: null,
        apiUrlExample: null,
        ticketsKey: connector.ticketsKey,
      },
      group: connector.group,
    };
  }

  // A connector's site is its URL when it names a tracker; an MCP server has none.
  private siteUrlOf(tracker: string | null, url: string | null): string | null {
    return tracker === null ? null : url;
  }
}
