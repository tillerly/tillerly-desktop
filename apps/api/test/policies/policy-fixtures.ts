import { NO_GUIDANCE } from '../../src/connectors/connectors.constants';
import type {
  ConnectorAuthMode,
  ConnectorKind,
  ConnectorView,
} from '../../src/connectors/connectors.types';
import type { ConnectorRole } from '../../src/connectors/integrations/integrations.types';
import type { TrackerKind } from '../../src/connectors/trackers/trackers.types';

// A member's connector as ConnectorsService answers it, for the Policy's utils: what a case sets, the
// rest as a custom MCP server stored with a credential has it.
export interface ConnectorFixture {
  id: string;
  key: string;
  name?: string;
  kind?: ConnectorKind;
  authMode?: ConnectorAuthMode;
  harnessServerName?: string | null;
  tracker?: TrackerKind | null;
  roles?: ConnectorRole[];
}

export const connectorViewOf = (fixture: ConnectorFixture): ConnectorView => ({
  id: fixture.id,
  key: fixture.key,
  name: fixture.name ?? fixture.key,
  description: '',
  kind: fixture.kind ?? 'mcp',
  authMode: fixture.authMode ?? 'credential',
  authScheme: 'bearer',
  url: null,
  harnessServerName: fixture.harnessServerName ?? null,
  tracker: fixture.tracker ?? null,
  roles: fixture.roles ?? [],
  siteUrl: null,
  builtIn: false,
  status: 'unknown',
  statusMessage: null,
  checkedAt: null,
  serverName: null,
  credential: null,
  usedBy: [],
  guidance: NO_GUIDANCE,
  group: 'other',
});
