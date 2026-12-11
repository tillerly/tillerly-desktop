import { VendorError } from '../connectors.errors';

// The agents' MCP server of an API failed the connection test (D166): it refused the token, or did not
// answer. Its status, when it answered one, is read against AGENT_MCP_REFUSED_STATUSES.
export class AgentMcpCheckFailed extends VendorError {
  readonly code = 'AGENT_MCP_CHECK_FAILED';
}
