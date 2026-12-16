import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { LogKind, RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { ADA } from './members';
import type {
  RunDetailView,
  RunLogView,
  RunView,
} from '@tillerly/contracts/runs/views/views.types';

// The sessions of the dashboard's tests, typed by the contract: a resolver's session in the status
// given, a line of its log, and a session as the lists show it.
//
// A resolver's session on PAYX-1423, in the status given: its log kept, its sandbox not reported.
export const runDetail = (id: string, status: RunStatus): RunDetailView => ({
  id,
  owner: ADA,
  actorType: 'resolver',
  slot: 1,
  slotName: 'Resolver 1',
  projectId: 'project-checkout',
  projectName: 'acme-loan-checkout-web',
  planId: null,
  planTitle: null,
  targetTicketKey: 'PAYX-1423',
  followUpTicketKey: null,
  trigger: 'manual',
  status,
  blockedReason: null,
  model: 'claude-opus-4-6',
  queuedAt: '2026-10-01T09:40:00.000Z',
  startedAt: '2026-10-01T09:41:00.000Z',
  finishedAt: null,
  durationMs: null,
  numTurns: null,
  costUsd: 8.11,
  error: null,
  ticketKeys: ['PAYX-1423'],
  harnessKey: 'claude-code',
  harnessVersion: '2.1.280 (Claude Code)',
  prompt: { kind: 'default', coreRevision: null, instructionsRevision: null },
  summary: null,
  permissionDenials: [],
  removedAt: null,
  logRemovedAt: null,
  sandbox: null,
  refusedFolders: [],
  planTicketId: null,
  stop: null,
});

// A line of a session's log, at 09:41.
export const logLine = (seq: number, kind: LogKind, message: string): RunLogView => ({
  seq,
  at: '2026-10-01T09:41:00.000Z',
  kind,
  nested: false,
  message,
  detail: null,
});

export interface SessionFields {
  id: string;
  actorType: ActorType;
  slot: number;
  status: RunStatus;
  targetTicketKey?: string | null;
  planTitle?: string | null;
  startedAt?: string | null;
}

// One of Ada's sessions as GET /api/runs lists it: the ticket, the plan and the start given.
export const sessionView = ({
  id,
  actorType,
  slot,
  status,
  targetTicketKey = null,
  planTitle = null,
  startedAt = null,
}: SessionFields): RunView => ({
  id,
  owner: ADA,
  actorType,
  slot,
  slotName: `${actorType} ${slot}`,
  projectId: 'project-checkout',
  projectName: 'acme-loan-checkout-web',
  planId: null,
  planTitle,
  targetTicketKey,
  followUpTicketKey: null,
  trigger: 'manual',
  status,
  blockedReason: null,
  model: null,
  queuedAt: '2026-10-01T09:40:00.000Z',
  startedAt,
  finishedAt: null,
  durationMs: null,
  numTurns: null,
  costUsd: null,
  error: null,
  ticketKeys: targetTicketKey === null ? [] : [targetTicketKey],
});
