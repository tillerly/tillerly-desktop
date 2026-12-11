import type { QueuedRunView } from '@tillerly/contracts/runs/runs.types';
import type {
  CostTotals,
  RunDetailView,
  RunLogView,
  RunView,
  TriageRunView,
} from '@tillerly/contracts/runs/views/views.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import { HOUR_MS } from '@tillerly/contracts/common/common.constants';
import { EXAMPLE_PROJECTS } from '../plans/plans.constants';
import type { SessionStart } from '../sessions/sessions.interface';
import type { AcmeWorld } from '../world/acme-world';
import { EXAMPLE_PERSON } from '../world/world.constants';
import type { FakeMember, TenantSeed } from '../world/world.interface';
import {
  ACTOR_IDS,
  BLOCKED_NO_RUNNER,
  EXAMPLE_HARNESS,
  EXAMPLE_PLAN_TITLES,
  EXAMPLE_RUNS,
  NO_RESULT,
  SLOT_NAMES,
} from './runs.constants';
import type {
  ExampleRun,
  FakeRun,
  RunEnding,
  RunFinish,
  RunProgress,
  RunsState,
} from './runs.interface';

// The runs' views, every field written: the example's runs of each tenant, a run the dashboard queues,
// and the lists, pages and totals the dashboard reads of them.
export class RunsBuilders {
  // The example's runs by the kind of tenant: Acme's, and none in a person's own.
  private readonly examples: Record<TenantKind, readonly ExampleRun[]> = {
    organization: EXAMPLE_RUNS,
    personal: [],
  };

  constructor(private readonly world: AcmeWorld) {}

  stateOf(seed: TenantSeed): RunsState {
    const owner = seed.members.find((member) => member.userId === EXAMPLE_PERSON.id);
    return {
      runs:
        owner === undefined
          ? []
          : this.examples[seed.tenant.kind].map((example) => this.exampleRunOf(example, owner)),
    };
  }

  // A run the dashboard asked for: queued, waiting for its owner's Runner — or blocked when none
  // is connected, which the dispatch says.
  queuedOf(start: SessionStart, id: string, blocked: boolean): RunDetailView {
    return {
      id,
      owner: this.ownerOf(start.asker.member),
      actorType: start.actorType,
      slot: 1,
      slotName: SLOT_NAMES[start.actorType],
      projectId: start.projectId,
      projectName: this.projectNameOf(start.projectId),
      planId: start.planId,
      planTitle: this.planTitleOf(start.planId),
      targetTicketKey: start.ticketKey,
      followUpTicketKey: null,
      trigger: 'manual',
      status: 'queued',
      blockedReason: blocked ? BLOCKED_NO_RUNNER : null,
      model: EXAMPLE_HARNESS.model,
      queuedAt: this.world.now(),
      startedAt: null,
      finishedAt: null,
      durationMs: null,
      numTurns: null,
      costUsd: null,
      error: null,
      ticketKeys: start.ticketKey === null ? [] : [start.ticketKey],
      removedAt: null,
      logRemovedAt: null,
      harnessKey: start.harnessKey ?? EXAMPLE_HARNESS.key,
      harnessVersion: EXAMPLE_HARNESS.version,
      prompt: { kind: 'default', coreRevision: null, instructionsRevision: null },
      summary: null,
      permissionDenials: [],
      sandbox: null,
      stop: null,
    };
  }

  // A line of a run's log, as its page reads it.
  logLineOf(line: Omit<RunLogView, 'at'>): RunLogView {
    return {
      seq: line.seq,
      at: this.world.now(),
      kind: line.kind,
      nested: line.nested,
      message: line.message,
      detail: line.detail,
    };
  }

  // A run as the lists read it.
  viewOf(detail: RunDetailView): RunView {
    return {
      id: detail.id,
      owner: { id: detail.owner.id, name: detail.owner.name },
      actorType: detail.actorType,
      slot: detail.slot,
      slotName: detail.slotName,
      projectId: detail.projectId,
      projectName: detail.projectName,
      planId: detail.planId,
      planTitle: detail.planTitle,
      targetTicketKey: detail.targetTicketKey,
      followUpTicketKey: detail.followUpTicketKey,
      trigger: detail.trigger,
      status: detail.status,
      blockedReason: detail.blockedReason,
      model: detail.model,
      queuedAt: detail.queuedAt,
      startedAt: detail.startedAt,
      finishedAt: detail.finishedAt,
      durationMs: detail.durationMs,
      numTurns: detail.numTurns,
      costUsd: detail.costUsd,
      error: detail.error,
      ticketKeys: detail.ticketKeys,
    };
  }

  // A run just queued, as the dashboard receives it when it asks for one.
  queuedViewOf(detail: RunDetailView): QueuedRunView {
    return {
      id: detail.id,
      actorId: ACTOR_IDS[detail.actorType],
      slot: detail.slot,
      projectId: detail.projectId,
      planId: detail.planId,
      planTicketId: null,
      followUpTicketId: null,
      sessionId: null,
      trigger: detail.trigger,
      status: detail.status,
      blockedReason: detail.blockedReason,
      harnessKey: detail.harnessKey,
      model: detail.model,
      queuedAt: detail.queuedAt,
      startedAt: detail.startedAt,
      finishedAt: detail.finishedAt,
      durationMs: detail.durationMs,
      numTurns: detail.numTurns,
      costUsd: detail.costUsd,
      summary: detail.summary,
      error: detail.error,
      removedAt: detail.removedAt,
    };
  }

  // A triage as the Triage page lists it: the bugs it filed are its tickets.
  triageOf(detail: RunDetailView): TriageRunView {
    return {
      id: detail.id,
      owner: { id: detail.owner.id, name: detail.owner.name },
      projectId: detail.projectId,
      projectName: detail.projectName,
      trigger: detail.trigger,
      status: detail.status,
      blockedReason: detail.blockedReason,
      queuedAt: detail.queuedAt,
      startedAt: detail.startedAt,
      finishedAt: detail.finishedAt,
      durationMs: detail.durationMs,
      costUsd: detail.costUsd,
      bugs: detail.ticketKeys,
    };
  }

  // What the agents cost: every run counted in every window — the example's runs are all recent —,
  // the last 7 days by agent.
  costsOf(runs: readonly FakeRun[]): CostTotals {
    const total = runs.reduce((sum, run) => sum + (run.detail.costUsd ?? 0), 0);
    const byActor = { triage: 0, resolver: 0, planner: 0, publisher: 0 };
    for (const run of runs) byActor[run.detail.actorType] += run.detail.costUsd ?? 0;
    return {
      todayUsd: total,
      last7DaysUsd: total,
      last30DaysUsd: total,
      totalUsd: total,
      runsToday: runs.length,
      byActor,
    };
  }

  // A run its Runner accepted: running from now.
  startedOf(detail: RunDetailView, at: string): RunDetailView {
    const progress = this.progressOf(detail);
    progress.status = 'running';
    progress.blockedReason = null;
    progress.startedAt = at;
    return this.withProgress(detail, progress);
  }

  // A run that ended: cancelled, or failed when its Runner could not start it.
  endedOf(detail: RunDetailView, ending: RunEnding): RunDetailView {
    const progress = this.progressOf(detail);
    progress.status = ending.status;
    progress.error = ending.error;
    progress.finishedAt = ending.at;
    return this.withProgress(detail, progress);
  }

  // A run its harness ran to the end: how it went, as its Runner reported it.
  finishedOf(detail: RunDetailView, finish: RunFinish): RunDetailView {
    const progress = this.progressOf(detail);
    progress.status = finish.status;
    progress.error = finish.failure;
    progress.finishedAt = finish.at;
    const result = finish.result ?? NO_RESULT;
    progress.durationMs = result.durationMs ?? null;
    progress.numTurns = result.numTurns ?? null;
    progress.costUsd = result.costUsd ?? null;
    progress.summary = result.summary ?? null;
    progress.permissionDenials = result.permissionDenials;
    return this.withProgress(detail, progress);
  }

  // A triage removed from the Triage page: its log gone, its cost kept.
  removedOf(detail: RunDetailView, at: string): RunDetailView {
    const progress = this.progressOf(detail);
    progress.removedAt = at;
    progress.logRemovedAt = at;
    return this.withProgress(detail, progress);
  }

  // A run's harness started its session: the model it runs.
  initOf(detail: RunDetailView, model: string | null): RunDetailView {
    const progress = this.progressOf(detail);
    progress.model = model ?? detail.model;
    return this.withProgress(detail, progress);
  }

  // What of a run moves while it lives.
  private progressOf(detail: RunDetailView): RunProgress {
    return {
      status: detail.status,
      blockedReason: detail.blockedReason,
      model: detail.model,
      startedAt: detail.startedAt,
      finishedAt: detail.finishedAt,
      durationMs: detail.durationMs,
      numTurns: detail.numTurns,
      costUsd: detail.costUsd,
      error: detail.error,
      summary: detail.summary,
      permissionDenials: detail.permissionDenials,
      removedAt: detail.removedAt,
      logRemovedAt: detail.logRemovedAt,
    };
  }

  private withProgress(detail: RunDetailView, progress: RunProgress): RunDetailView {
    return {
      id: detail.id,
      owner: detail.owner,
      actorType: detail.actorType,
      slot: detail.slot,
      slotName: detail.slotName,
      projectId: detail.projectId,
      projectName: detail.projectName,
      planId: detail.planId,
      planTitle: detail.planTitle,
      targetTicketKey: detail.targetTicketKey,
      followUpTicketKey: detail.followUpTicketKey,
      trigger: detail.trigger,
      status: progress.status,
      blockedReason: progress.blockedReason,
      model: progress.model,
      queuedAt: detail.queuedAt,
      startedAt: progress.startedAt,
      finishedAt: progress.finishedAt,
      durationMs: progress.durationMs,
      numTurns: progress.numTurns,
      costUsd: progress.costUsd,
      error: progress.error,
      ticketKeys: detail.ticketKeys,
      removedAt: progress.removedAt,
      logRemovedAt: progress.logRemovedAt,
      harnessKey: detail.harnessKey,
      harnessVersion: detail.harnessVersion,
      prompt: detail.prompt,
      summary: progress.summary,
      permissionDenials: progress.permissionDenials,
      sandbox: detail.sandbox,
      stop: detail.stop,
    };
  }

  private exampleRunOf(example: ExampleRun, owner: FakeMember): FakeRun {
    const queuedAt = this.world.isoAgo(example.queuedHoursAgo * HOUR_MS);
    const startedAt = this.world.isoAgo(example.queuedHoursAgo * HOUR_MS - 1000);
    return {
      detail: this.exampleDetailOf(example, owner, queuedAt, startedAt),
      logs: example.logs.map((line, index) => ({
        seq: index + 1,
        at: startedAt,
        kind: line.kind,
        nested: false,
        message: line.message,
        detail: null,
      })),
      ownerUserId: owner.userId,
      runToken: null,
      prompt: '',
    };
  }

  private exampleDetailOf(
    example: ExampleRun,
    owner: FakeMember,
    queuedAt: string,
    startedAt: string,
  ): RunDetailView {
    return {
      id: example.id,
      owner: this.ownerOf(owner),
      actorType: example.actorType,
      slot: 1,
      slotName: SLOT_NAMES[example.actorType],
      projectId: example.projectId,
      projectName: this.projectNameOf(example.projectId),
      planId: example.planId,
      planTitle: this.planTitleOf(example.planId),
      targetTicketKey: example.ticketKeys[0] ?? null,
      followUpTicketKey: null,
      trigger: 'manual',
      status: example.status,
      blockedReason: null,
      model: EXAMPLE_HARNESS.model,
      queuedAt,
      startedAt,
      finishedAt: this.finishedAtOf(example, startedAt),
      durationMs: example.durationMs,
      numTurns: example.durationMs === null ? null : 12,
      costUsd: example.costUsd,
      error: example.error,
      ticketKeys: example.ticketKeys,
      removedAt: null,
      logRemovedAt: null,
      harnessKey: EXAMPLE_HARNESS.key,
      harnessVersion: EXAMPLE_HARNESS.version,
      prompt: { kind: 'default', coreRevision: null, instructionsRevision: null },
      summary: example.summary,
      permissionDenials: [],
      sandbox: null,
      stop: null,
    };
  }

  private finishedAtOf(example: ExampleRun, startedAt: string): string | null {
    return example.durationMs === null
      ? null
      : new Date(new Date(startedAt).getTime() + example.durationMs).toISOString();
  }

  private ownerOf(member: FakeMember): RunDetailView['owner'] {
    return { id: member.id, name: this.world.nameOf(member.userId) };
  }

  private projectNameOf(projectId: string | null): string | null {
    return projectId === null ? null : (EXAMPLE_PROJECTS.get(projectId)?.name ?? projectId);
  }

  // The example's plan by its title; a plan the dashboard made by its id.
  private planTitleOf(planId: string | null): string | null {
    return planId === null ? null : (EXAMPLE_PLAN_TITLES.get(planId) ?? planId);
  }
}
