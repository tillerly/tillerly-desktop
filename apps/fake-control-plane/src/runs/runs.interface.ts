import type { ReportedResult } from './runs.types';
import type { RunDetailView, RunLogView } from '@tillerly/contracts/runs/views/views.types';

// A run of the example or of a session the dashboard started: its page as the dashboard reads
// it, its log, whose it is — the person whose Runner runs it — and the token its session's calls of
// the /mcp relay carry (null for the example's runs, which no Runner holds).
export interface FakeRun {
  detail: RunDetailView;
  logs: RunLogView[];
  ownerUserId: string;
  runToken: string | null;
  // The words of its prompt, sent in its job.
  prompt: string;
}

// The runs of a tenant.
export interface RunsState {
  runs: FakeRun[];
}

// A run found among the tenants: the tenant it is in, and the run.
export interface LocatedRun {
  tenantId: string;
  run: FakeRun;
}

// What of a run moves while it lives: its status and how it went.
export interface RunProgress {
  status: RunDetailView['status'];
  blockedReason: string | null;
  model: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  numTurns: number | null;
  costUsd: number | null;
  error: string | null;
  summary: string | null;
  permissionDenials: string[];
  removedAt: string | null;
  logRemovedAt: string | null;
}

// A run ended before its harness ran to the end: cancelled, or not started by its Runner.
export interface RunEnding {
  status: 'cancelled' | 'failed';
  error: string | null;
  at: string;
}

// A run its harness ran to the end, as its Runner reported it.
export interface RunFinish {
  status: 'succeeded' | 'failed';
  failure: string | null;
  result: ReportedResult;
  at: string;
}

// A run of the example: what differs between them, the rest written alike by the builder.
export interface ExampleRun {
  id: string;
  actorType: RunDetailView['actorType'];
  status: RunDetailView['status'];
  projectId: string | null;
  planId: string | null;
  ticketKeys: string[];
  queuedHoursAgo: number;
  durationMs: number | null;
  costUsd: number | null;
  summary: string | null;
  error: string | null;
  logs: ExampleLogLine[];
}

export interface ExampleLogLine {
  kind: RunLogView['kind'];
  message: string;
}
