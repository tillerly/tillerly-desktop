import type { z } from 'zod';
import type { HarnessEvent } from '../harnesses/harnesses.types';
import type { logKindSchema, runFailureKindSchema, runStatusSchema } from './runs.validators';

export type RunStatus = z.infer<typeof runStatusSchema>;

export type RunFailureKind = z.infer<typeof runFailureKindSchema>;

export type LogKind = z.infer<typeof logKindSchema>;

export type ResultEvent = Extract<HarnessEvent, { type: 'result' }>;

export type InitEvent = Extract<HarnessEvent, { type: 'init' }>;

// Why the dashboard, the timeout, MCP servers nothing hid (unknown_servers), MCP servers it was given
// that did not load (servers_missing, D182) or the Runner's own stop (shutdown) stopped a running
// process.
export type StopReason =
  'cancelled' | 'timeout' | 'unknown_servers' | 'servers_missing' | 'shutdown' | null;
