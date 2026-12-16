import { Injectable } from '@nestjs/common';
import type { NewDomainEvent } from '../domain-events/domain-events.interface';
import type { Prisma } from '../generated/prisma/client';
import type { NewRun, RunOutcome, RunStatusOf } from './runs.interface';
import type { RefusedFolder, SandboxReport } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { RunBlockedCode, RunEventName, QueuedRunView } from './runs.types';
import type { QueuedRunRow, RunEventRow, RunStatusOfRow } from './prisma/prisma-run.types';

// The rows of a run's lifecycle — a new run, the run just queued, its ending, the tools it was
// denied, its events — and the selects its statements read them by.
//
// What a Run event says of its run, and the Jira key of the ticket it works on, if any.
export const runEventSelect = {
  id: true,
  tenantId: true,
  status: true,
  error: true,
  projectId: true,
  planId: true,
  planTicketId: true,
  followUpTicketId: true,
  actor: { select: { type: true } },
  planTicket: { select: { ticketKey: true } },
  followUpTicket: { select: { key: true } },
} satisfies Prisma.RunSelect;

// A run's status and owner, as a cancel or a removal reads them.
export const runStatusOfSelect = { status: true, memberId: true } satisfies Prisma.RunSelect;

// Every column of a run, in the order of the schema: what the dashboard receives when it queues one.
export const queuedRunSelect = {
  id: true,
  actorId: true,
  slot: true,
  projectId: true,
  planId: true,
  planTicketId: true,
  followUpTicketId: true,
  sessionId: true,
  trigger: true,
  status: true,
  blockedReason: true,
  harnessKey: true,
  model: true,
  queuedAt: true,
  startedAt: true,
  finishedAt: true,
  durationMs: true,
  numTurns: true,
  costUsd: true,
  summary: true,
  error: true,
  removedAt: true,
} satisfies Prisma.RunSelect;

// The rows of a run's lifecycle: a new run, the run just queued, its status, its events.
@Injectable()
export class RunLifecycleMapper {
  // A new run's row: its owner's columns are named as an OwnerRef names them.
  // The owner's two columns, never the owner spread: a route hands on the member signed in, whose
  // role, teams and user ride along with the same two ids, and a column Prisma does not know fails
  // the write.
  toCreateData({ owner: { tenantId, memberId }, ...run }: NewRun): Prisma.RunUncheckedCreateInput {
    return { ...run, tenantId, memberId };
  }

  toQueued(row: QueuedRunRow): QueuedRunView {
    return {
      ...row,
      queuedAt: row.queuedAt.toISOString(),
      startedAt: row.startedAt?.toISOString() ?? null,
      removedAt: row.removedAt?.toISOString() ?? null,
      finishedAt: row.finishedAt?.toISOString() ?? null,
    };
  }

  // The tools a run's harness denied, in the order its result named them; none when it reported no
  // result.
  toDenialRows(
    runId: string,
    tools: readonly string[] | null,
  ): Prisma.RunPermissionDenialCreateManyInput[] {
    return (tools ?? []).map((tool, position) => ({ runId, position, tool }));
  }

  // A run's ending, as its row holds it: every column of its outcome but the denials and the
  // destinations, which are rows of their own; its sandbox's mode and count of the destinations past
  // those kept, null when its Runner reported no sandbox (D133).
  toFinishData(outcome: RunOutcome): Prisma.RunUncheckedUpdateManyInput {
    return {
      status: outcome.status,
      finishedAt: outcome.finishedAt,
      durationMs: outcome.durationMs,
      numTurns: outcome.numTurns,
      costUsd: outcome.costUsd,
      summary: outcome.summary,
      error: outcome.error,
      failureKind: outcome.failureKind,
      blockedReason: null,
      blockedCode: null,
      sandboxMode: outcome.sandbox?.mode ?? null,
      otherDestinations: outcome.sandbox?.otherDestinations ?? null,
    };
  }

  // The destinations of a confined session's commands, as its Runner counted them (D133).
  toHostRows(runId: string, sandbox: SandboxReport | null): Prisma.RunHostCreateManyInput[] {
    return (sandbox?.destinations ?? []).map((destination) => ({
      runId,
      host: destination.host,
      port: destination.port,
      connections: destination.connections,
      firstAt: new Date(destination.firstAt),
      lastAt: new Date(destination.lastAt),
      refused: destination.refused,
    }));
  }

  // The folders it was refused, in the order its Runner named them (D206).
  toRefusedFolderRows(
    runId: string,
    folders: readonly RefusedFolder[],
  ): Prisma.RunRefusedFolderCreateManyInput[] {
    return folders.map((folder, position) => ({
      runId,
      position,
      kind: folder.kind,
      path: folder.path,
    }));
  }

  toStatusOf(row: RunStatusOfRow): RunStatusOf {
    return { status: row.status, ownerId: row.memberId };
  }

  // The subject is the Jira key of the ticket the run works on; a plan's turn has none.
  toRunEvent(name: RunEventName, row: RunEventRow): NewDomainEvent {
    return {
      subjectKey: row.planTicket?.ticketKey ?? row.followUpTicket?.key ?? null,
      tenantId: row.tenantId,
      event: {
        name,
        payload: {
          runId: row.id,
          actorType: row.actor.type,
          status: row.status,
          projectId: row.projectId,
          planId: row.planId,
          planTicketId: row.planTicketId,
          followUpTicketId: row.followUpTicketId,
          error: row.error,
        },
      },
    };
  }

  // A queued run's reason to wait changed (D150): the run as its other events say it, and the code of
  // why it waits, never the reason, which names the member.
  toRunBlocked(row: RunEventRow, code: RunBlockedCode): NewDomainEvent {
    return {
      subjectKey: row.planTicket?.ticketKey ?? row.followUpTicket?.key ?? null,
      tenantId: row.tenantId,
      event: {
        name: 'RunBlocked',
        payload: {
          runId: row.id,
          actorType: row.actor.type,
          status: row.status,
          projectId: row.projectId,
          planId: row.planId,
          planTicketId: row.planTicketId,
          followUpTicketId: row.followUpTicketId,
          error: row.error,
          code,
        },
      },
    };
  }
}
