import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import {
  credentialSelect,
  CredentialMapper,
  storedCredentialSelect,
} from '../credentials/credential.mapper';
import type {
  ConnectorForUse,
  ConnectorRecord,
  ConnectorViewFacts,
  IntegratedConnector,
  NewConnector,
} from './connectors.interface';
import type { ConnectorForUseRow, ConnectorRow } from './prisma/prisma-connector.types';
import { ConnectorNamesUtils } from './utils/connector-names.utils';
import { IntegrationsUtils } from './integrations/utils/integrations.utils';
import { storedTrackerSchema } from './trackers/trackers.validators';
import type { ConnectorKind, ConnectorView } from './connectors.types';
import type { StoredCredential } from '../credentials/credentials.interface';

// The connector's mapper: the selects a connector is read with — `connectorSelect` for its views,
// its credential without the secret, and `connectorForUseSelect` for the code that calls it — and
// row → record → view (`roles` from `IntegrationsUtils`), `toIntegrated`, and the kind of a
// connector a human adds (`kindOf`).
//
// The connector as its views read it: its credential without the secret, and the names of the
// projects that use it.
export const connectorSelect = {
  id: true,
  tenantId: true,
  memberId: true,
  key: true,
  name: true,
  description: true,
  kind: true,
  authMode: true,
  authScheme: true,
  url: true,
  harnessServerName: true,
  tracker: true,
  builtIn: true,
  status: true,
  statusMessage: true,
  checkedAt: true,
  credential: { select: credentialSelect },
  // The projects that use it, in any role: it cannot be deleted while one does.
  projects: { select: { project: { select: { name: true } } } },
} satisfies Prisma.ConnectorSelect;

// The connector as the code that calls it reads it: the only select that reaches the secret.
export const connectorForUseSelect = {
  id: true,
  tenantId: true,
  memberId: true,
  key: true,
  name: true,
  kind: true,
  authMode: true,
  authScheme: true,
  url: true,
  harnessServerName: true,
  tracker: true,
  builtIn: true,
  credential: { select: storedCredentialSelect },
} satisfies Prisma.ConnectorSelect;

@Injectable()
export class ConnectorMapper {
  constructor(
    private readonly credentials: CredentialMapper,
    private readonly names: ConnectorNamesUtils,
    private readonly integrations: IntegrationsUtils,
  ) {}

  toRecord(row: ConnectorRow): ConnectorRecord {
    return {
      tenantId: row.tenantId,
      memberId: row.memberId,
      id: row.id,
      key: row.key,
      name: row.name,
      description: row.description,
      kind: row.kind,
      authMode: row.authMode,
      authScheme: row.authScheme,
      url: row.url,
      harnessServerName: row.harnessServerName,
      tracker: storedTrackerSchema.parse(row.tracker),
      builtIn: row.builtIn,
      status: row.status,
      statusMessage: row.statusMessage,
      checkedAt: row.checkedAt,
      credential: row.credential && this.credentials.toRecord(row.credential),
      usedBy: Array.from(new Set(row.projects.map(({ project }) => project.name))).sort(),
    };
  }

  // The connector for use carrying another credential than its stored one: a credential tried before it
  // is stored (D223).
  withCredential(connector: ConnectorForUse, credential: StoredCredential): ConnectorForUse {
    return {
      tenantId: connector.tenantId,
      memberId: connector.memberId,
      id: connector.id,
      key: connector.key,
      name: connector.name,
      kind: connector.kind,
      authMode: connector.authMode,
      authScheme: connector.authScheme,
      url: connector.url,
      harnessServerName: connector.harnessServerName,
      tracker: connector.tracker,
      builtIn: connector.builtIn,
      credential,
    };
  }

  toForUse(row: ConnectorForUseRow): ConnectorForUse {
    return {
      tenantId: row.tenantId,
      memberId: row.memberId,
      id: row.id,
      key: row.key,
      name: row.name,
      kind: row.kind,
      authMode: row.authMode,
      authScheme: row.authScheme,
      url: row.url,
      harnessServerName: row.harnessServerName,
      tracker: storedTrackerSchema.parse(row.tracker),
      builtIn: row.builtIn,
      credential: row.credential && this.credentials.toStored(row.credential),
    };
  }

  toView(
    connector: ConnectorRecord,
    { siteUrl, credential, harnessKey, guidance, group }: ConnectorViewFacts,
  ): ConnectorView {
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
      roles: this.integrations.rolesOf(connector),
      siteUrl,
      builtIn: connector.builtIn,
      status: connector.status,
      statusMessage: connector.statusMessage,
      checkedAt: connector.checkedAt?.toISOString() ?? null,
      serverName: this.names.serverNameOf(connector, harnessKey),
      credential,
      usedBy: connector.usedBy,
      guidance,
      group,
    };
  }

  // What the rules of a project read of a connector it is given: the roles it fills.
  toIntegrated(connector: ConnectorRecord): IntegratedConnector {
    return {
      id: connector.id,
      name: connector.name,
      roles: this.integrations.rolesOf(connector),
      tracker: connector.tracker,
    };
  }

  // A connector a human adds is an MCP server, or, with a tracker, a site the service reads itself.
  kindOf({ tracker }: NewConnector): ConnectorKind {
    return tracker ? 'api' : 'mcp';
  }
}
