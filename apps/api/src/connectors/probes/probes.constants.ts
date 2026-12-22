import { VENDOR_TIMEOUT_MS } from '../connectors.constants';

// How long a connection test waits for a remote MCP server's tools: as long as for a vendor's API.
export const MCP_PROBE_TIMEOUT_MS = VENDOR_TIMEOUT_MS;

// The statuses of the agents' MCP server of an API that refuse its token in a connection test (D166):
// a 401, and a 403 — a legacy token, one missing Execute on the MCP tool, or a server no group of the
// member allows —, since the agents can then do nothing through it.
export const AGENT_MCP_REFUSED_STATUSES: readonly number[] = [401, 403];

// The most of a failure's words a connection test says of the agents' MCP server: the server's
// sentence, not a page of it.
export const AGENT_MCP_CAUSE_MAX_CHARS = 300;

// What the MCP SDK puts before what a server answered to a failed request ("Streamable HTTP error:
// Error POSTing to endpoint: {…}"): the transport's words, which no person reads.
export const MCP_TRANSPORT_PREFIX = /^Streamable HTTP error: (?:Error POSTing to endpoint: )?/;
