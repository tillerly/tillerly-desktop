import type { ToolsRefusal } from './ticket-tools.interface';
import { RUNNER_SERVER } from '../protocol/runs/runs.constants';
import { MINUTE_MS } from '../common/common.constants';
import { JSON_BODY_MAX_BYTES } from '../protocol/common/common.constants';

// Where the Runner's server listens (D24, D86): the loopback only (LOCAL_HOST), at a port the system
// picks when the Runner starts — its tools under TOOLS_PATH, and under RELAY_PATH the workflow MCP
// server of the control plane, which it relays its sessions' calls to with its own token (D94).
export const TOOLS_PATH = '/mcp';
export const RELAY_PATH = '/workflow';

// The largest request the Runner's server reads on each path: a tool of its own takes a ticket's key,
// but ask_permission the input of the harness's tool it is about (D154), as large as a workflow tool's
// call — what the API's JSON body parser takes.
export const MAX_BODY_BYTES: Readonly<Record<string, number>> = {
  [TOOLS_PATH]: JSON_BODY_MAX_BYTES,
  [RELAY_PATH]: JSON_BODY_MAX_BYTES,
};

// The headers of a session's call the relay sends on, beside the body: what the MCP transport reads.
// Its Authorization is the run token, sent as RUN_TOKEN_HEADER; the Runner's own token replaces it.
export const RELAYED_HEADERS: readonly string[] = ['accept', 'mcp-protocol-version'];

// How long the relay waits for the control plane to answer a call: a workflow tool may call the
// tracker or the code host.
export const RELAY_TIMEOUT_MS = 5 * MINUTE_MS;

// What the Runner's MCP server answers a token of no session it runs now, unknown or expired alike,
// and a request it cannot read.
export const TOOLS_UNKNOWN_TOKEN: ToolsRefusal = {
  status: 401,
  code: 'UNKNOWN_TOKEN',
  message: 'Unknown or expired token.',
};
export const TOOLS_BAD_REQUEST: ToolsRefusal = {
  status: 400,
  code: 'BAD_REQUEST',
  message: 'The request is not JSON-RPC.',
};
// What the relay answers when the control plane did not: the session's call is not lost silently.
export const RELAY_UNREACHABLE: ToolsRefusal = {
  status: 502,
  code: 'CONTROL_PLANE_UNREACHABLE',
  message: 'The control plane could not be reached: try again.',
};

// How the Runner's MCP server names itself to a session.
export const RUNNER_SERVER_INFO = { name: RUNNER_SERVER, version: '0.1.0' };
