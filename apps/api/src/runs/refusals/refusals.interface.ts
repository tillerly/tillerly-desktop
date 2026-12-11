import type { DestinationRefusal } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { ActorType } from '../../actors/actors.types';

// What a member's sessions of one agent were refused, asked of their runs (D155): those that
// finished since `since`, the destinations refused for one of `refusals` on any port but `exceptPort`,
// at most `limit` of each kind, the newest first.
export interface RunRefusalsQuery {
  agent: ActorType;
  since: Date;
  refusals: readonly DestinationRefusal[];
  exceptPort: number;
  limit: number;
}

// A tool a harness denied the sessions, by its name in that harness's words (`mcp__<server>__<tool>`
// for Claude Code): how many sessions, the last time (ISO), and the last session.
export interface DeniedToolFact {
  tool: string;
  harnessKey: string;
  runs: number;
  lastAt: string;
  lastRunId: string;
}

// A host and a port the Runner's proxy refused the sessions.
export interface RefusedHostFact {
  host: string;
  port: number;
  runs: number;
  lastAt: string;
  lastRunId: string;
}

export interface RunRefusals {
  tools: DeniedToolFact[];
  hosts: RefusedHostFact[];
}
