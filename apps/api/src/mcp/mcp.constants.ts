import { WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';

// How the workflow MCP server names itself to a session: by the name its grants give it.
export const WORKFLOW_SERVER_INFO = { name: WORKFLOW_SERVER, version: '0.2.0' };

export const NOT_ALLOWED = { status: 405, message: 'Method not allowed' };
export const UNKNOWN_TOKEN = { status: 401, message: 'Unknown or expired run token' };
