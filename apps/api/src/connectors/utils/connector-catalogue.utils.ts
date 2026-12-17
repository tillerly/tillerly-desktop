import { Inject, Injectable } from '@nestjs/common';
import { TRAILING_SLASHES } from '../../common/common.constants';
import {
  CONNECTOR_CATALOGUE,
  CUSTOM_CONNECTOR_GROUP,
  NO_GUIDANCE,
  NO_MINIMUM_TOOLS,
} from '../connectors.constants';
import type {
  AgentMcpServer,
  CatalogueAgentMcp,
  CatalogueConnector,
  ConnectorDefaults,
  ConnectorForUse,
  ConnectorMinimumTools,
} from '../connectors.interface';
import type { AgentMcpBase, ConnectorGroup, ConnectorGuidance } from '../connectors.types';
import type { TrackerKind } from '../trackers/trackers.types';

// Where the agents' MCP server of an API is, by what its catalogue URL is joined after (D166): nothing,
// the URL is whole; or the connector's URL less its trailing slashes — none while it has no URL.
const AGENT_MCP_URLS: Record<
  AgentMcpBase,
  (server: CatalogueAgentMcp, connectorUrl: string | null) => string | null
> = {
  none: (server) => server.url,
  connector_url: (server, connectorUrl) =>
    connectorUrl === null ? null : `${connectorUrl.replace(TRAILING_SLASHES, '')}${server.url}`,
};

// Which of them the connection test asks for its tools (D166): the one under the connector's URL,
// which moves with the API the card tests; a server at an address of its own (GitHub's) is not asked
// yet (tasks.md).
const TESTED_AGENT_MCP: Record<AgentMcpBase, boolean> = { none: false, connector_url: true };

// The catalogue the plug-ins bring (CONNECTOR_CATALOGUE), read by key: what every member is given, what
// the dashboard says of a connector, and the fewest tools its MCP server answers with. A connector a
// human added is in none of it.
@Injectable()
export class ConnectorCatalogueUtils {
  constructor(
    @Inject(CONNECTOR_CATALOGUE) private readonly catalogue: readonly CatalogueConnector[],
  ) {}

  // The rows ensured for every member, every plug-in's in the order of their list (D30).
  defaults(): ConnectorDefaults[] {
    return this.catalogue.map(({ defaults }) => defaults);
  }

  // What the dashboard says of a connector, as its plug-in names it: nothing for one a human added.
  guidanceOf(key: string): ConnectorGuidance {
    return this.of(key)?.guidance ?? NO_GUIDANCE;
  }

  // Where the dashboard lists a connector: its plug-in's group; one a human added is Tickets'
  // when it is a site of a tracker, else Other's.
  groupOf(key: string, tracker: TrackerKind | null): ConnectorGroup {
    return this.of(key)?.group ?? CUSTOM_CONNECTOR_GROUP[tracker === null ? 'none' : 'tracker'];
  }

  // The fewest tools the catalogue expects of a connector's MCP server: none for most.
  minimumToolsOf(key: string): ConnectorMinimumTools {
    return this.of(key)?.defaults.minimumTools ?? NO_MINIMUM_TOOLS;
  }

  // The MCP server the agents reach an API through with its credential, for a session given
  // tools on it (agentKeys, the servers of its grants): none for most, none for any other session.
  agentMcpFor(connector: ConnectorForUse, agentKeys: readonly string[]): AgentMcpServer | null {
    return agentKeys.includes(connector.key) ? this.agentMcpOf(connector) : null;
  }

  // The MCP server the agents reach an API through with its credential, whatever the session,
  // at its URL (D166): none for most, none while it is under a connector's URL the connector lacks.
  agentMcpOf(connector: ConnectorForUse): AgentMcpServer | null {
    const server = this.agentMcpRowOf(connector.key);
    return server && this.resolved(server, connector.url);
  }

  // The agents' MCP server of an API the connection test asks for its tools (D166): the one under its
  // connector's URL; none for the others.
  testedAgentMcpOf(connector: ConnectorForUse): AgentMcpServer | null {
    const server = this.agentMcpRowOf(connector.key);
    return server && TESTED_AGENT_MCP[server.base] ? this.resolved(server, connector.url) : null;
  }

  private agentMcpRowOf(key: string): CatalogueAgentMcp | null {
    return this.of(key)?.agentMcp ?? null;
  }

  // The server at its URL, by what its catalogue URL is joined after; none when it cannot be told.
  private resolved(server: CatalogueAgentMcp, connectorUrl: string | null): AgentMcpServer | null {
    const url = AGENT_MCP_URLS[server.base](server, connectorUrl);
    return url === null ? null : { url, headers: server.headers };
  }

  private of(key: string): CatalogueConnector | undefined {
    return this.catalogue.find((connector) => connector.defaults.key === key);
  }
}
