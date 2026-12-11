import type { z } from 'zod';
import type { LogKind } from '../runs/runs.types';
import type {
  agentPolicySchema,
  fileAccessSchema,
  gitAccessSchema,
  harnessAuthModeSchema,
  harnessReportSchema,
  harnessServerSchema,
  harnessServerStatusSchema,
  harnessUsageReadingSchema,
  harnessUsageReportSchema,
  harnessUsageWindowSchema,
  loadedServerSchema,
  mcpGrantSchema,
  shellAccessSchema,
} from './harnesses.validators';

export type HarnessAuthMode = z.infer<typeof harnessAuthModeSchema>;

export type HarnessServerStatus = z.infer<typeof harnessServerStatusSchema>;

export type HarnessServer = z.infer<typeof harnessServerSchema>;

export type LoadedServer = z.infer<typeof loadedServerSchema>;

export type HarnessReport = z.infer<typeof harnessReportSchema>;

export type HarnessUsageReport = z.infer<typeof harnessUsageReportSchema>;

// A limit of the plan of the account logged in the harness: how much of it is used, and when it
// starts again (as the harness words it).
export type HarnessUsageWindow = z.infer<typeof harnessUsageWindowSchema>;

export type FileAccess = z.infer<typeof fileAccessSchema>;

export type ShellAccess = z.infer<typeof shellAccessSchema>;

export type GitAccess = z.infer<typeof gitAccessSchema>;

export type GitAccessKind = GitAccess['access'];

export type McpGrant = z.infer<typeof mcpGrantSchema>;

export type AgentPolicy = z.infer<typeof agentPolicySchema>;

// What a harness prints, as the service understands it: a line of the run's log, the start of the
// session, or its outcome.
export type HarnessEvent =
  | { type: 'log'; kind: LogKind; message: string; nested: boolean; detail?: string }
  | {
      type: 'init';
      model?: string;
      sessionId?: string;
      mcpServers: LoadedServer[];
    }
  | {
      type: 'result';
      isError: boolean;
      subtype?: string;
      durationMs?: number;
      numTurns?: number;
      costUsd?: number;
      summary?: string;
      permissionDenials: string[];
    };

export type HarnessUsageReading = z.infer<typeof harnessUsageReadingSchema>;
