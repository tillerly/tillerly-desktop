import { Injectable } from '@nestjs/common';
import type { HarnessCheckResult } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { ConnectorKind } from '../connectors.types';
import type {
  AgentMcpServer,
  ConnectorForUse,
  CredentialPartFacts,
  CredentialPartRule,
  RunConnectorPart,
  RunConnectors,
} from '../connectors.interface';

// What a connector stored with a credential brings to a run, the first row that applies: what keeps
// its credential from being used blocks the run; an API — called by this service, for the resolvers
// through the workflow MCP tools — adds nothing, its key only gates the run, unless the agent is given
// tools on its vendor's MCP server with the same credential (GitHub's); an MCP server with no
// URL blocks it. When none applies, the server joins the session's MCP configuration under its key,
// with the credential as headers (RunConnectorPartsUtils.inTheRun).
const PARTS: readonly CredentialPartRule[] = [
  {
    applies: ({ problem }) => problem !== null,
    part: ({ problem }) => ({ blocker: problem ?? '' }),
  },
  {
    applies: ({ connector, server }) =>
      !connector.credential || (connector.kind === 'api' && server === null),
    part: () => ({}),
  },
  {
    applies: ({ server }) => !server,
    part: ({ connector }) => ({
      blocker: `${connector.name} has no MCP server URL: set it on the Connectors page`,
    }),
  },
];

// The MCP server a stored credential reaches in the session, by the connector's kind: an MCP
// connector's own URL; an API's vendor's server, when the catalogue gives one for the session.
const SERVERS: Record<
  ConnectorKind,
  (connector: ConnectorForUse, agentServer: AgentMcpServer | null) => AgentMcpServer | null
> = {
  mcp: (connector) => (connector.url ? { url: connector.url, headers: {} } : null),
  api: (_connector, agentServer) => agentServer,
};

// `RunConnectorPartsUtils`: what each connector brings to a run's connectors — the part of a
// stored credential, from a table, and of a server the harness authorizes (`harnessPartOf`) —, the
// headers its server is sent, and what each part adds under its key (`addTo`).
@Injectable()
export class RunConnectorPartsUtils {
  constructor(private readonly optional: OptionalUtils) {}

  private readonly inTheRun: Pick<CredentialPartRule, 'part'> = {
    part: ({ server, headers }) => ({
      harnessName: null,
      mcpServer: {
        type: 'http',
        url: server?.url ?? '',
        headers: this.headersOf(server?.headers ?? {}, headers()),
      },
    }),
  };

  serverOf(connector: ConnectorForUse, agentServer: AgentMcpServer | null): AgentMcpServer | null {
    return SERVERS[connector.kind](connector, agentServer);
  }

  credentialPartOf(facts: CredentialPartFacts): RunConnectorPart {
    return (PARTS.find((rule) => rule.applies(facts)) ?? this.inTheRun).part(facts);
  }

  // The headers a server is sent: its own (the toolsets GitHub's opens), then the credential's,
  // which win a name both give.
  headersOf(
    serverHeaders: Record<string, string>,
    credentialHeaders: Record<string, string>,
  ): Record<string, string> {
    return Object.fromEntries(
      Object.entries(serverHeaders).concat(Object.entries(credentialHeaders)),
    );
  }

  // A server the harness authorizes: the name it knows it by, and what its status says when the
  // harness cannot reach it.
  harnessPartOf(harnessName: string, check: HarnessCheckResult): RunConnectorPart {
    return { harnessName, ...this.optional.fieldsWhen(!check.ok, { blocker: check.message }) };
  }

  // What a connector's part adds to the run's connectors, under its key: the name the harness knows
  // its server by (null for one of the session's configuration), the server, and what blocks the
  // run — each only when the part has it.
  addTo(connectors: RunConnectors, key: string, part: RunConnectorPart): void {
    Object.assign(
      connectors.harnessNames,
      this.optional.fieldsWhen(part.harnessName !== undefined, { [key]: part.harnessName }),
    );
    Object.assign(connectors.mcpServers, this.optional.presentFields({ [key]: part.mcpServer }));
    connectors.blockers.push(...this.optional.listOf(part.blocker));
  }
}
