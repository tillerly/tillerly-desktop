import { Injectable } from '@nestjs/common';
import { HarnessDescriptors } from '../../harnesses/descriptors/harness-descriptors';
import type { ConnectorAuthMode, ConnectorNaming } from '../connectors.types';

// What a connector's server is called in a session, by the rule of the harness that runs it
// (HarnessDescriptor.toolPrefixOf), resolved by the harness's key: nothing here knows a harness.
@Injectable()
export class ConnectorNamesUtils {
  constructor(private readonly descriptors: HarnessDescriptors) {}

  // The name of a connector's server before the harness's rule, by who authorizes it: the one the
  // harness knows it by, or the key it has in the session's MCP configuration — as the Runner's
  // permissions name its grants.
  private readonly serverNames: Record<ConnectorAuthMode, (connector: ConnectorNaming) => string> =
    {
      harness: (connector) => this.harnessNameOf(connector),
      credential: (connector) => connector.key,
    };

  // A tool of the connector's server, read back from the name a harness gave it (D155): null when the
  // name is no tool of that server, or the harness is not one this service knows.
  toolOf(harnessKey: string, connector: ConnectorNaming, harnessTool: string): string | null {
    return (
      this.descriptors
        .find(harnessKey)
        ?.toolOf(this.serverNames[connector.authMode](connector), harnessTool) ?? null
    );
  }

  // The name the harness gives a server's tools, as its permissions name them: Claude Code reports
  // a claude.ai connector as "claude.ai Datadog" but names its tools mcp__claude_ai_Datadog__*.
  toolPrefixOf(harnessKey: string, serverName: string): string {
    return this.descriptors.get(harnessKey).toolPrefixOf(serverName);
  }

  // The name of the server whose tools the agents call: the harness's for a connector it
  // authorizes, the key for one this service configures; none for an API this service calls.
  serverNameOf(connector: ConnectorNaming, harnessKey: string): string | null {
    return connector.kind === 'api'
      ? null
      : connector.authMode === 'harness'
        ? this.toolPrefixOf(harnessKey, this.harnessNameOf(connector))
        : connector.key;
  }

  // The name the harness knows a connector by, when the harness authorizes it.
  harnessNameOf(connector: Pick<ConnectorNaming, 'name' | 'harnessServerName'>): string {
    return connector.harnessServerName ?? connector.name;
  }
}
