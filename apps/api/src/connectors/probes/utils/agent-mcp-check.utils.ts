import { Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../../../common/assert';
import { AGENT_MCP_CAUSE_MAX_CHARS } from '../probes.constants';
import { AgentMcpCheckFailed } from '../probes.errors';
import type { AgentMcpFailureRule, McpProbeResult } from '../probes.interface';

// What the agents' MCP server failed with, the first row that applies: it refused the token, or it
// did not answer. When none applies, it answered.
const FAILURES: readonly AgentMcpFailureRule[] = [
  {
    applies: (result) => result.rejected,
    message: (name, status, cause) =>
      `${name}'s MCP server, which the agents use, refused the token (${status}): ${cause}`,
  },
  {
    applies: (result) => !result.ok,
    message: (name, _status, cause) =>
      `${name}'s MCP server, which the agents use, did not answer: ${cause}`,
  },
];

// The check of the agents' MCP server of an API, in a connection test (D166): what the probe read,
// said in the test's words — its tools counted —, or thrown as the failure it is, with the status the
// server answered, which the test reads against AGENT_MCP_REFUSED_STATUSES.
@Injectable()
export class AgentMcpCheckUtils {
  messageOf(connectorName: string, result: McpProbeResult): string {
    assertNoRefusal(this.failureOf(connectorName, result));
    return `The agents can use ${connectorName}'s MCP server: ${result.toolNames.length} tools`;
  }

  private failureOf(connectorName: string, result: McpProbeResult): AgentMcpCheckFailed | null {
    const rule = FAILURES.find((each) => each.applies(result));
    const cause = (result.cause ?? '').slice(0, AGENT_MCP_CAUSE_MAX_CHARS);
    return rule
      ? new AgentMcpCheckFailed(
          rule.message(connectorName, result.status, cause),
          result.status ?? undefined,
        )
      : null;
  }
}
