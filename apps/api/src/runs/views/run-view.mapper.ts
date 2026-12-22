import { Injectable } from '@nestjs/common';
import type { OwnerView, Unnamed } from '../../tenancy/tenancy.types';
import type { Prisma } from '../../generated/prisma/client';
import type { ActorType } from '../../actors/actors.types';
import { ACTOR_SANDBOXED } from '../../actors/actor-definitions.constants';
import type {
  ActorCost,
  CostSums,
  SpendRow,
  RunSpan,
  WaitingReason,
  TicketRunFact,
  ActiveTicketRun,
  RunPromptVersionRef,
} from './views.interface';
import type {
  CostByActor,
  SpendRowRecord,
  CostTotals,
  RunDetailView,
  RunLogView,
  RunSandboxView,
  RunView,
  TriageRunView,
} from './views.types';
import type {
  RunHostRow,
  RunLogRow,
  RunSpanRow,
  WaitingReasonRow,
  RunViewRow,
  TicketRunFactRow,
  ActiveTicketRunRow,
  TriageRunRow,
} from '../prisma/prisma-run.types';
import type { Destination } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import { SlotNameUtils } from '../utils/slot-name.utils';
import { RunPromptUtils } from './utils/run-prompt.utils';
import { runBlockedCodeSchema } from '../runs.validators';
import type { SessionStopView } from '../../work/stops/stops.types';

// A run as the dashboard and the other modules read it: the selects of its views and
// `RunViewMapper`, which builds `RunView`, `RunDetailView` (its prompt by `RunPromptUtils.viewOf`,
// its destinations, D133, its stop, D159), `TriageRunView`, `RunLogView`, the cost totals, the
// waiting reasons, Outcomes' rows (`toSpendRow`, `toTicketRunFact`, `toRunSpan`) and the Builder's
// (`toActiveTicketRun`). A session's and
// a triage's view is read with its owner's member id (`Unnamed`), and written whole with its owner
// once the service read the owners of the list (`toNamedView`, `toNamedTriage`, `toNamedDetail`).
//
// The denied tools are the rows of `run_permission_denials`, read in their order; the destinations
// the rows of `runs_hosts`, the refused first, then by connections, host and port (`runHostOrder`);
// the folders it was refused (D206) those of `run_refused_folders`, in their order.
export const runViewSelect = {
  id: true,
  memberId: true,
  slot: true,
  projectId: true,
  planId: true,
  planTicketId: true,
  trigger: true,
  status: true,
  blockedReason: true,
  model: true,
  harnessKey: true,
  harnessVersion: true,
  customPrompt: true,
  corePromptRevision: true,
  defaultInstructionsRevision: true,
  // The version it ran, as its page names it: the version's prompt and number.
  promptVersion: { select: { promptId: true, number: true, prompt: { select: { name: true } } } },
  sandboxMode: true,
  otherDestinations: true,
  queuedAt: true,
  startedAt: true,
  finishedAt: true,
  durationMs: true,
  numTurns: true,
  costUsd: true,
  summary: true,
  error: true,
  permissionDenials: { select: { tool: true }, orderBy: { position: 'asc' } },
  refusedFolders: { select: { kind: true, path: true }, orderBy: { position: 'asc' } },
  removedAt: true,
  logRemovedAt: true,
  actor: { select: { type: true } },
  project: { select: { name: true } },
  plan: { select: { title: true } },
  planTicket: { select: { ticketKey: true, planId: true, plan: { select: { title: true } } } },
  followUpTicket: { select: { key: true } },
  tickets: { select: { ticket: { select: { key: true } } } },
} satisfies Prisma.RunSelect;

// A triage as the Triage page lists it, with the bugs it filed: the tickets of its human actions.
export const triageRunSelect = {
  id: true,
  memberId: true,
  projectId: true,
  trigger: true,
  status: true,
  blockedReason: true,
  queuedAt: true,
  startedAt: true,
  finishedAt: true,
  durationMs: true,
  costUsd: true,
  project: { select: { name: true } },
  humanActions: {
    where: { ticketKey: { not: null } },
    select: { ticketKey: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.RunSelect;

// A destination of a session's commands (D133), in the order its page lists them: the refused first,
// then the most connected.
export const runHostSelect = {
  host: true,
  port: true,
  connections: true,
  firstAt: true,
  lastAt: true,
  refused: true,
} satisfies Prisma.RunHostSelect;
export const runHostOrder = [
  { refused: { sort: 'asc', nulls: 'last' } },
  { connections: 'desc' },
  { host: 'asc' },
  { port: 'asc' },
] satisfies Prisma.RunHostOrderByWithRelationInput[];

export const runLogSelect = {
  seq: true,
  at: true,
  kind: true,
  nested: true,
  message: true,
  detail: true,
} satisfies Prisma.RunLogSelect;

// What Outcomes reads of a session of a Builder ticket, and what links it to its ticket.
export const ticketRunFactSelect = {
  costUsd: true,
  planId: true,
  planTicketId: true,
  planTicket: { select: { planId: true } },
  followUpTicket: { select: { key: true } },
} satisfies Prisma.RunSelect;

// What the Builder reads of an active session of its tickets (D219): the Step it moves, by its actor,
// whether it started, why it waits, and what links it to its ticket.
export const activeTicketRunSelect = {
  actor: { select: { type: true } },
  status: true,
  blockedReason: true,
  planId: true,
  planTicketId: true,
  planTicket: { select: { planId: true } },
  followUpTicket: { select: { key: true } },
} satisfies Prisma.RunSelect;

export const waitingReasonSelect = {
  blockedReason: true,
  blockedCode: true,
} satisfies Prisma.RunSelect;

export const runSpanSelect = {
  id: true,
  memberId: true,
  startedAt: true,
  finishedAt: true,
} satisfies Prisma.RunSelect;

// The runs as the dashboard reads them: a session, a triage, a line of a log. Their owners are read
// by MembersService.ownersOf.
@Injectable()
export class RunViewMapper {
  constructor(
    private readonly slots: SlotNameUtils,
    private readonly prompts: RunPromptUtils,
  ) {}

  // What the agents cost, from the database's sums: a window with no run costs nothing.
  toCostTotals(sums: CostSums): CostTotals {
    return {
      todayUsd: sums.today.costUsd ?? 0,
      last7DaysUsd: sums.last7Days ?? 0,
      last30DaysUsd: sums.last30Days ?? 0,
      totalUsd: sums.total ?? 0,
      runsToday: sums.today.runs,
      byActor: this.toCostByActor(sums.last7DaysByActor),
    };
  }

  // Every actor type, the cost of its actors summed: the organization may have one of a type, or
  // none that ran.
  private toCostByActor(costs: readonly ActorCost[]): CostByActor {
    const of = (type: ActorType): number =>
      costs
        .filter((cost) => cost.type === type)
        .reduce((sum, cost) => sum + (cost.costUsd ?? 0), 0);
    return {
      triage: of('triage'),
      resolver: of('resolver'),
      planner: of('planner'),
      publisher: of('publisher'),
    };
  }

  toView(row: RunViewRow): Unnamed<RunView> {
    return {
      id: row.id,
      ownerId: row.memberId,
      actorType: row.actor.type,
      slot: row.slot,
      slotName: this.slots.nameOf({ actorType: row.actor.type, slot: row.slot }),
      projectId: row.projectId,
      projectName: row.project?.name ?? null,
      planId: this.planIdOf(row),
      planTitle: this.planTitleOf(row),
      targetTicketKey: row.planTicket?.ticketKey ?? null,
      followUpTicketKey: row.followUpTicket?.key ?? null,
      trigger: row.trigger,
      status: row.status,
      blockedReason: row.blockedReason,
      model: row.model,
      queuedAt: row.queuedAt.toISOString(),
      startedAt: this.isoOf(row.startedAt),
      finishedAt: this.isoOf(row.finishedAt),
      durationMs: row.durationMs,
      numTurns: row.numTurns,
      costUsd: row.costUsd,
      error: row.error,
      ticketKeys: row.tickets.map((link) => link.ticket.key),
    };
  }

  // A session of the list, with its owner.
  toNamedView(run: Unnamed<RunView>, owner: OwnerView): RunView {
    return {
      id: run.id,
      actorType: run.actorType,
      slot: run.slot,
      slotName: run.slotName,
      projectId: run.projectId,
      projectName: run.projectName,
      planId: run.planId,
      planTitle: run.planTitle,
      targetTicketKey: run.targetTicketKey,
      followUpTicketKey: run.followUpTicketKey,
      trigger: run.trigger,
      status: run.status,
      blockedReason: run.blockedReason,
      model: run.model,
      queuedAt: run.queuedAt,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      durationMs: run.durationMs,
      numTurns: run.numTurns,
      costUsd: run.costUsd,
      error: run.error,
      ticketKeys: run.ticketKeys,
      owner,
    };
  }

  // The plan it works on: its own, or the plan of its ticket.
  private planIdOf(row: RunViewRow): string | null {
    return row.planId ?? row.planTicket?.planId ?? null;
  }

  private planTitleOf(row: RunViewRow): string | null {
    return row.plan?.title ?? row.planTicket?.plan.title ?? null;
  }

  private isoOf(at: Date | null): string | null {
    return at?.toISOString() ?? null;
  }

  toTriage(row: TriageRunRow): Unnamed<TriageRunView> {
    return {
      id: row.id,
      ownerId: row.memberId,
      projectId: row.projectId,
      projectName: row.project?.name ?? null,
      trigger: row.trigger,
      status: row.status,
      blockedReason: row.blockedReason,
      queuedAt: row.queuedAt.toISOString(),
      startedAt: this.isoOf(row.startedAt),
      finishedAt: this.isoOf(row.finishedAt),
      durationMs: row.durationMs,
      costUsd: row.costUsd,
      bugs: Array.from(
        new Set(row.humanActions.flatMap(({ ticketKey }) => (ticketKey ? [ticketKey] : []))),
      ),
    };
  }

  // A triage of the Triage page, with its owner.
  toNamedTriage(triage: Unnamed<TriageRunView>, owner: OwnerView): TriageRunView {
    return {
      id: triage.id,
      projectId: triage.projectId,
      projectName: triage.projectName,
      trigger: triage.trigger,
      status: triage.status,
      blockedReason: triage.blockedReason,
      queuedAt: triage.queuedAt,
      startedAt: triage.startedAt,
      finishedAt: triage.finishedAt,
      durationMs: triage.durationMs,
      costUsd: triage.costUsd,
      bugs: triage.bugs,
      owner,
    };
  }

  // A session as its page reads it, with the destinations of its commands (D133).
  toDetail(
    row: RunViewRow,
    hosts: readonly RunHostRow[],
    stop: SessionStopView | null,
  ): Unnamed<RunDetailView> {
    const view = this.toView(row);
    return {
      id: view.id,
      ownerId: view.ownerId,
      actorType: view.actorType,
      slot: view.slot,
      slotName: view.slotName,
      projectId: view.projectId,
      projectName: view.projectName,
      planId: view.planId,
      planTitle: view.planTitle,
      targetTicketKey: view.targetTicketKey,
      followUpTicketKey: view.followUpTicketKey,
      trigger: view.trigger,
      status: view.status,
      blockedReason: view.blockedReason,
      model: view.model,
      queuedAt: view.queuedAt,
      startedAt: view.startedAt,
      finishedAt: view.finishedAt,
      durationMs: view.durationMs,
      numTurns: view.numTurns,
      costUsd: view.costUsd,
      error: view.error,
      ticketKeys: view.ticketKeys,
      removedAt: this.isoOf(row.removedAt),
      logRemovedAt: this.isoOf(row.logRemovedAt),
      harnessKey: row.harnessKey,
      harnessVersion: row.harnessVersion,
      prompt: this.prompts.viewOf({
        version: this.promptVersionOf(row.promptVersion),
        firstVersion: row.customPrompt,
        coreRevision: row.corePromptRevision,
        instructionsRevision: row.defaultInstructionsRevision,
      }),
      summary: row.summary,
      permissionDenials: row.permissionDenials.map(({ tool }) => tool),
      sandbox: row.sandboxMode === null ? null : this.sandboxOf(row.sandboxMode, row, hosts),
      sandboxed: ACTOR_SANDBOXED[view.actorType],
      refusedFolders: row.refusedFolders.map(({ kind, path }) => ({ kind, path })),
      planTicketId: row.planTicketId,
      stop,
    };
  }

  // A session's page, with its owner.
  toNamedDetail(run: Unnamed<RunDetailView>, owner: OwnerView): RunDetailView {
    return {
      id: run.id,
      actorType: run.actorType,
      slot: run.slot,
      slotName: run.slotName,
      projectId: run.projectId,
      projectName: run.projectName,
      planId: run.planId,
      planTitle: run.planTitle,
      targetTicketKey: run.targetTicketKey,
      followUpTicketKey: run.followUpTicketKey,
      trigger: run.trigger,
      status: run.status,
      blockedReason: run.blockedReason,
      model: run.model,
      queuedAt: run.queuedAt,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      durationMs: run.durationMs,
      numTurns: run.numTurns,
      costUsd: run.costUsd,
      error: run.error,
      ticketKeys: run.ticketKeys,
      removedAt: run.removedAt,
      logRemovedAt: run.logRemovedAt,
      harnessKey: run.harnessKey,
      harnessVersion: run.harnessVersion,
      prompt: run.prompt,
      summary: run.summary,
      permissionDenials: run.permissionDenials,
      sandbox: run.sandbox,
      sandboxed: run.sandboxed,
      refusedFolders: run.refusedFolders,
      planTicketId: run.planTicketId,
      stop: run.stop,
      owner,
    };
  }

  private promptVersionOf(row: RunViewRow['promptVersion']): RunPromptVersionRef | null {
    return row && { promptId: row.promptId, name: row.prompt.name, number: row.number };
  }

  private sandboxOf(
    mode: RunSandboxView['mode'],
    row: RunViewRow,
    hosts: readonly RunHostRow[],
  ): RunSandboxView {
    return {
      mode,
      destinations: hosts.map((host) => this.toDestination(host)),
      otherDestinations: row.otherDestinations ?? 0,
    };
  }

  private toDestination(row: RunHostRow): Destination {
    return {
      host: row.host,
      port: row.port,
      connections: row.connections,
      firstAt: row.firstAt.toISOString(),
      lastAt: row.lastAt.toISOString(),
      refused: row.refused,
    };
  }

  toLog(row: RunLogRow): RunLogView {
    return {
      seq: row.seq,
      at: row.at.toISOString(),
      kind: row.kind,
      nested: row.nested,
      message: row.message,
      detail: row.detail,
    };
  }

  toSpendRow(row: SpendRowRecord): SpendRow {
    return {
      group: row.group,
      period: row.period,
      bucket: row.bucket,
      agent: row.agent,
      costUsd: row.cost_usd,
      sessions: row.sessions,
      interrupted: row.interrupted,
    };
  }

  toTicketRunFact(row: TicketRunFactRow): TicketRunFact {
    return {
      costUsd: row.costUsd,
      planId: row.planId,
      planTicketId: row.planTicketId,
      planTicketPlanId: row.planTicket?.planId ?? null,
      followUpKey: row.followUpTicket?.key ?? null,
    };
  }

  toActiveTicketRun(row: ActiveTicketRunRow): ActiveTicketRun {
    return {
      actorType: row.actor.type,
      status: row.status,
      blockedReason: row.blockedReason,
      planId: row.planId,
      planTicketId: row.planTicketId,
      planTicketPlanId: row.planTicket?.planId ?? null,
      followUpKey: row.followUpTicket?.key ?? null,
    };
  }

  // A queued run's wait, its stored code read by its schema (the database's CHECK holds it).
  toWaitingReason(row: WaitingReasonRow): WaitingReason {
    return {
      reason: row.blockedReason ?? '',
      code: runBlockedCodeSchema.nullable().parse(row.blockedCode),
    };
  }

  toRunSpan(row: RunSpanRow): RunSpan {
    return {
      id: row.id,
      memberId: row.memberId,
      startedAt: row.startedAt,
      finishedAt: row.finishedAt,
    };
  }
}
