import { Injectable } from '@nestjs/common';
import { ACTOR_PROFILES } from '../actors/actor-definitions.constants';
import { ResolverSlotsUtils } from '../actors/utils/resolver-slots.utils';
import type { Prisma } from '../generated/prisma/client';
import { projectSelect, ProjectMapper } from '../projects/project.mapper';
import { storedBranchSchema } from '../work/work.validators';
import { runBlockedCodeSchema } from './runs.validators';
import type { PlannableFollowUpTicket, PlannableRun, RunActor, RunningRun } from './runs.interface';
import type {
  ActorConfigurationRow,
  ActorRow,
  PlannableRunRow,
  PreviousSessionRow,
  RunningRunRow,
} from './prisma/prisma-run.types';
import { BuildStateUtils } from '../work/builds/utils/build-state.utils';
import { TicketSessionsUtils } from '../work/tickets/utils/ticket-sessions.utils';

// A queued or running run as the queue, its preparation and its dispatch read it: its selects
// (`plannableRunSelect`, `runningRunSelect`, `runActorSelectOf`) and `PlannableRunMapper`, which
// maps their rows to a `PlannableRun`, a `RunningRun` and the `RunActor` of a member.
//
// A follow-up ticket's stored branch is read through `storedBranchSchema`: a branch that is not a
// resolver's reads as null, so no session runs git with it nor reads it in its instructions.
export const runActorSelect = { id: true, type: true, name: true } satisfies Prisma.ActorSelect;

// What an organization set of an actor (D45): its instances.
export const actorConfigurationSelect = {
  actorId: true,
  instances: true,
} satisfies Prisma.ActorConfigurationSelect;

// An actor with the configuration of one organization.
export const runActorSelectOf = (tenantId: string) =>
  ({
    ...runActorSelect,
    configurations: { where: { tenantId }, select: actorConfigurationSelect },
  }) satisfies Prisma.ActorSelect;

// The run's owner: their name, for a waiting reason, and their own number of resolvers (D58), read
// from the members' rows and their settings.
const runOwnerSelect = {
  user: { select: { name: true } },
  settings: { select: { resolverSlots: true } },
} satisfies Prisma.MemberSelect;

// What the preparation of a queued run reads.
// When a session on a follow-up's ticket ran: the comments on its tracker since it started are new
// to the next session (D82).
export const previousSessionSelect = {
  queuedAt: true,
  startedAt: true,
  finishedAt: true,
} satisfies Prisma.RunSelect;

export const plannableRunSelect = {
  id: true,
  tenantId: true,
  memberId: true,
  actorId: true,
  slot: true,
  projectId: true,
  planId: true,
  planTicketId: true,
  blockedReason: true,
  blockedCode: true,
  actor: { select: runActorSelect },
  // The configurations of the run's tenant, one per actor at most: its actor's is picked.
  tenant: { select: { actorConfigurations: { select: actorConfigurationSelect } } },
  member: { select: runOwnerSelect },
  project: { select: projectSelect },
  // The plan of a planner or publisher run, with its repositories: their connectors are its own, and
  // the publisher writes the Documentation of the one Publish stored on the plan.
  plan: {
    select: {
      id: true,
      ownerId: true,
      title: true,
      documentationProjectId: true,
      projects: { select: { project: { select: projectSelect } } },
    },
  },
  planTicket: {
    select: {
      planId: true,
      ticketKey: true,
      position: true,
      type: true,
      branch: true,
      title: true,
      plan: { select: { title: true, ownerId: true } },
    },
  },
  followUpTicket: {
    select: {
      id: true,
      key: true,
      projectId: true,
      status: true,
      branch: true,
      pullRequestId: true,
      headCommit: true,
      builds: {
        select: {
          provider: true,
          pipeline: true,
          number: true,
          commit: true,
          state: true,
          webUrl: true,
        },
      },
      // The session that ended last on it, each way they link to it: its follow-ups and its claims.
      followUpRuns: {
        where: { finishedAt: { not: null } },
        orderBy: { finishedAt: 'desc' },
        take: 1,
        select: previousSessionSelect,
      },
      runs: {
        where: { run: { finishedAt: { not: null } } },
        orderBy: { run: { finishedAt: 'desc' } },
        take: 1,
        select: { run: { select: previousSessionSelect } },
      },
    },
  },
} satisfies Prisma.RunSelect;

// A run left running: what its preparation read, and when it started.
export const runningRunSelect = {
  ...plannableRunSelect,
  startedAt: true,
  queuedAt: true,
} satisfies Prisma.RunSelect;

// A queued or running run as the queue, its preparation and its dispatch read it (PlannableRun), and
// the actor with what runs of it for a member.
@Injectable()
export class PlannableRunMapper {
  constructor(
    private readonly projects: ProjectMapper,
    private readonly builds: BuildStateUtils,
    private readonly resolverSlots: ResolverSlotsUtils,
    private readonly sessions: TicketSessionsUtils,
  ) {}

  // The actor with what runs of it for a member: the organization's number among its configurations
  // (the actor's own when it set none, ACTOR_PROFILES), the member's own below it when they set one
  // (ResolverSlotsUtils, D58, D72). A single-instance actor's number is 1, whatever the member's.
  toActor(
    row: ActorRow,
    configurations: readonly ActorConfigurationRow[],
    own: number | null,
  ): RunActor {
    const configured = configurations.find((configuration) => configuration.actorId === row.id);
    const maximum = configured?.instances ?? ACTOR_PROFILES[row.type].instances;
    return {
      id: row.id,
      type: row.type,
      name: row.name,
      configuration: { instances: this.resolverSlots.slotsOf(maximum, own) },
    };
  }

  toPlannable(row: PlannableRunRow): PlannableRun {
    return {
      id: row.id,
      owner: { tenantId: row.tenantId, memberId: row.memberId },
      actorId: row.actorId,
      slot: row.slot,
      projectId: row.projectId,
      planId: row.planId,
      planTicketId: row.planTicketId,
      blockedReason: row.blockedReason,
      blockedCode: runBlockedCodeSchema.nullable().parse(row.blockedCode),
      planOwnerId: row.plan?.ownerId ?? row.planTicket?.plan.ownerId ?? null,
      ownerName: row.member.user.name,
      actor: this.toActor(
        row.actor,
        row.tenant.actorConfigurations,
        row.member.settings?.resolverSlots ?? null,
      ),
      project: row.project && this.projects.toRecord(row.project),
      plan: row.plan && {
        id: row.plan.id,
        title: row.plan.title,
        documentationProjectId: row.plan.documentationProjectId,
        repositories: row.plan.projects.map((link) => this.projects.toRecord(link.project)),
      },
      planTicket: row.planTicket && {
        planId: row.planTicket.planId,
        ticketKey: row.planTicket.ticketKey,
        position: row.planTicket.position,
        type: row.planTicket.type,
        branch: row.planTicket.branch,
        title: row.planTicket.title,
        planTitle: row.planTicket.plan.title,
      },
      followUpTicket: row.followUpTicket && this.toFollowUpTicket(row.followUpTicket),
    };
  }

  // A run started before has its start; one without (never written so) counts from its queuing.
  toRunning(row: RunningRunRow): RunningRun {
    return { ...this.toPlannable(row), startedAt: row.startedAt ?? row.queuedAt };
  }

  // The ticket a follow-up session goes back to, with the builds of its head commit: a red one
  // makes the session a fix of the build.
  // Since when the comments on a ticket's tracker are new to its follow-up: since the session that
  // ended last on it started (when it was queued, for one that never started) — a comment written
  // while it worked may not have been read by it. Null when none ended.
  private trackerSinceOf(sessions: readonly PreviousSessionRow[]): Date | null {
    const last = this.sessions.lastEndedOf(sessions);
    return last && (last.startedAt ?? last.queuedAt);
  }

  private toFollowUpTicket({
    builds,
    headCommit,
    followUpRuns,
    runs,
    ...ticket
  }: NonNullable<PlannableRunRow['followUpTicket']>): PlannableFollowUpTicket {
    return {
      ...ticket,
      trackerSince: this.trackerSinceOf([...followUpRuns, ...runs.map(({ run }) => run)]),
      branch: storedBranchSchema.parse(ticket.branch),
      headBuild: this.builds.foldHead(headCommit, builds),
      failedBuilds: this.builds
        .failedOf(headCommit, builds)
        .map(({ provider, pipeline, webUrl }) => ({ provider, pipeline, webUrl })),
    };
  }
}
