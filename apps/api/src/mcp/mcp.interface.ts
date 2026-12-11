import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RunContext } from '../runs/runs.interface';
import type { TicketStatus } from '../work/work.types';

// What a resolver's tools say of a ticket.
export interface TicketOut {
  key: string;
  resolver: number;
  status: TicketStatus;
  branch: string | null;
  pullRequestId: number | null;
  lastCommentSeen: string | null;
  notes: string | null;
}

// The tools of one role, registered on a server bound to the run that holds the token.
export interface ToolRegistrar<Context extends RunContext> {
  register(server: McpServer, context: Context): void;
}

export interface JsonRpcRefusal {
  status: number;
  message: string;
}
