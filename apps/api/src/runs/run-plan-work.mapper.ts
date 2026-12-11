import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { projectSelect, ProjectMapper } from '../projects/project.mapper';
import type {
  PlannerTurn,
  PlanRunFacts,
  PlanTicketsRef,
  PlanWorkRun,
  StartedForTicket,
  TicketRunRef,
} from './runs.interface';
import type {
  PlanActiveRunRow,
  PlannerTurnRow,
  PlanRunFactsRows,
  PlanWorkRunRow,
  StartedForRow,
  TicketRunRow,
} from './prisma/prisma-run.types';
import type { PlanActiveRun } from './runs.types';

// An active session on a plan's work, as a Reassign reads it: the ticket it is on, by what it does.
export const planWorkRunSelect = {
  id: true,
  status: true,
  slot: true,
  projectId: true,
  actor: { select: { type: true } },
  followUpTicket: { select: { key: true } },
  planTicket: { select: { ticketKey: true } },
  tickets: { select: { ticket: { select: { key: true } } }, take: 1 },
} satisfies Prisma.RunSelect;

// The planned ticket a resolver session was started for, as a claim reads it (StartedForTicket): its
// own Builder ticket (D80) or its plan's, whichever exists by then.
export const startedForSelect = {
  planTicket: {
    select: {
      ticketKey: true,
      title: true,
      type: true,
      branch: true,
      builderTicket: { select: { createdAt: true } },
      plan: { select: { builderTicket: { select: { createdAt: true } } } },
    },
  },
} satisfies Prisma.RunSelect;

export const ticketRunSelect = {
  id: true,
  planTicketId: true,
  status: true,
} satisfies Prisma.RunSelect;

export const planActiveRunSelect = {
  id: true,
  planId: true,
  status: true,
  blockedReason: true,
  startedAt: true,
  actor: { select: { type: true } },
} satisfies Prisma.RunSelect;

export const plannerTurnSelect = {
  id: true,
  title: true,
  epicKey: true,
  createEpic: true,
  harnessSessionId: true,
  // Planning's table, read with the plan: what its conversation started with.
  conversationPrompt: {
    select: { promptVersionId: true, coreRevision: true, defaultInstructionsRevision: true },
  },
  projects: { select: { project: { select: projectSelect } } },
  messages: {
    select: { id: true, role: true, content: true, runId: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.PlanSelect;

// The runs as Planning's work reads them: a plan's sessions and costs, its planned tickets' sessions,
// the planned ticket a session was started for, and a planner turn's conversation.
@Injectable()
export class RunPlanWorkMapper {
  constructor(private readonly projects: ProjectMapper) {}

  // The ticket it follows up, else the one it implements, else the one it was linked to.
  toPlanWorkRun(row: PlanWorkRunRow): PlanWorkRun {
    return {
      id: row.id,
      status: row.status,
      actorType: row.actor.type,
      slot: row.slot,
      projectId: row.projectId,
      ticketKey:
        row.followUpTicket?.key ?? row.planTicket?.ticketKey ?? row.tickets[0]?.ticket.key ?? null,
    };
  }

  toStartedFor(row: StartedForRow): StartedForTicket | null {
    return (
      row.planTicket && {
        key: row.planTicket.ticketKey,
        summary: row.planTicket.title,
        type: row.planTicket.type,
        branch: row.planTicket.branch,
        builderStartedAt:
          row.planTicket.builderTicket?.createdAt ??
          row.planTicket.plan.builderTicket?.createdAt ??
          null,
      }
    );
  }

  toTicketRun(row: TicketRunRow): TicketRunRef {
    return row;
  }

  // The facts of each plan of a list, in its order: its first active session as the rows come, what
  // its planning cost and what its tickets' sessions cost, 0 for none.
  toPlanRunFactsOf(plans: readonly PlanTicketsRef[], rows: PlanRunFactsRows): PlanRunFacts[] {
    const planning = new Map(rows.planning.map((row) => [row.planId, row._sum.costUsd ?? 0]));
    const tickets = new Map(
      rows.implementation.map((row) => [row.planTicketId, row._sum.costUsd ?? 0]),
    );
    return plans.map(({ planId, planTicketIds }) => ({
      activeRun: this.toPlanActiveRun(rows.active.find((run) => run.planId === planId) ?? null),
      planningCostUsd: planning.get(planId) ?? 0,
      implementationCostUsd: planTicketIds.reduce((sum, id) => sum + (tickets.get(id) ?? 0), 0),
    }));
  }

  // Only the planner and the publisher answer or publish a plan.
  toPlanActiveRun(row: PlanActiveRunRow | null): PlanActiveRun | null {
    const actorType = row?.actor.type;
    return row && (actorType === 'planner' || actorType === 'publisher')
      ? {
          id: row.id,
          actorType,
          status: row.status,
          blockedReason: row.blockedReason,
          startedAt: row.startedAt?.toISOString() ?? null,
        }
      : null;
  }

  toPlannerTurn(row: PlannerTurnRow): PlannerTurn {
    return {
      id: row.id,
      title: row.title,
      epicKey: row.epicKey,
      createEpic: row.createEpic,
      harnessSessionId: row.harnessSessionId,
      conversationPrompt: {
        versionId: row.conversationPrompt?.promptVersionId ?? null,
        coreRevision: row.conversationPrompt?.coreRevision ?? null,
        defaultInstructionsRevision: row.conversationPrompt?.defaultInstructionsRevision ?? null,
      },
      repositories: row.projects.map((link) => this.projects.toRecord(link.project)),
      messages: row.messages,
    };
  }
}
