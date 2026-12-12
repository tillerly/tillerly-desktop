import { Injectable } from '@nestjs/common';
import type { NewDomainEvent } from '../../domain-events/domain-events.interface';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import type { Prisma } from '../../generated/prisma/client';
import type {
  FollowedTicket,
  NewTicket,
  TicketEventFacts,
  TicketListing,
  TicketRecord,
  TicketSessions,
  TicketWaiting,
  WaitingTicket,
} from '../work.interface';
import type {
  FollowedRow,
  TicketListingRow,
  TicketRow,
  TicketSessionsRow,
  TicketTenantRow,
} from './prisma/prisma-ticket.types';
import { BuildStateUtils } from '../builds/utils/build-state.utils';
import { storedBranchSchema } from '../work.validators';
import { storedTrackerSchema } from '../../connectors/trackers/trackers.validators';
import { FOLLOWS_COMMENTS } from './prisma/prisma-ticket.queries';
import { PlannedTicketUtils } from './utils/planned-ticket.utils';
import { TicketSessionsUtils } from './utils/ticket-sessions.utils';
import { OwnerUtils } from '../../tenancy/utils/owner.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { OwnedRow, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { TicketView } from '../work.types';

// The tickets' selects and what their rows become: a `TicketRecord`, a `TicketListing` (the branch
// read through `storedBranchSchema`), the sessions of a ticket, a followed ticket, the `TicketView`
// with its derived fields, a new ticket's row and the events `TicketStatusChanged` and
// `HeadCommitChanged`.
export const ticketSelect = {
  id: true,
  tenantId: true,
  ownerId: true,
  projectId: true,
  key: true,
  slot: true,
  branch: true,
  pullRequestId: true,
  headCommit: true,
  status: true,
  lastCommentSeen: true,
  reviewCommentCursor: true,
  waitingSince: true,
  notes: true,
  claimedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TicketSelect;

// What an event of a ticket says about it.
export const ticketEventSelect = {
  id: true,
  tenantId: true,
  projectId: true,
  key: true,
  status: true,
} satisfies Prisma.TicketSelect;

export const ticketListingSelect = {
  ...ticketSelect,
  summary: true,
  project: { select: { name: true, codeHost: true, codeHostRepo: true } },
  // The sessions that claimed it, and the plan of the planned ticket each was started for.
  runs: {
    select: {
      run: {
        select: {
          costUsd: true,
          durationMs: true,
          status: true,
          finishedAt: true,
          queuedAt: true,
          planTicket: { select: { planId: true } },
        },
      },
    },
  },
  followUpRuns: { orderBy: { queuedAt: 'desc' }, take: 1, select: { id: true, status: true } },
  builds: { select: { provider: true, pipeline: true, number: true, commit: true, state: true } },
} satisfies Prisma.TicketSelect;

// Every session of a ticket: the ones that claimed it and the follow-ups.
export const ticketSessionsSelect = {
  ...ticketSelect,
  project: {
    select: {
      name: true,
      enabled: true,
      codeHost: true,
      codeHostRepo: true,
      // Its Tickets: the tracker the answer listener reads (D192).
      connectors: {
        where: { role: 'tickets' as const },
        select: { connector: { select: { name: true, tracker: true, builtIn: true, url: true } } },
      },
    },
  },
  runs: { select: { run: { select: { status: true, queuedAt: true, finishedAt: true } } } },
  followUpRuns: { select: { status: true, queuedAt: true, finishedAt: true } },
  builds: { select: { provider: true, pipeline: true, number: true, commit: true, state: true } },
} satisfies Prisma.TicketSelect;

export const followedSelect = {
  ...ticketSelect,
  project: {
    select: {
      codeHost: true,
      codeHostRepo: true,
      enabled: true,
      present: true,
      // One resolver following its comments is enough.
      configurations: { where: FOLLOWS_COMMENTS, select: { id: true }, take: 1 },
    },
  },
} satisfies Prisma.TicketSelect;

@Injectable()
export class TicketMapper {
  constructor(
    private readonly sessions: TicketSessionsUtils,
    private readonly builds: BuildStateUtils,
    private readonly planned: PlannedTicketUtils,
    private readonly codeHosts: CodeHostsService,
    private readonly owners: OwnerUtils,
    private readonly optional: OptionalUtils,
  ) {}

  toRecord(row: TicketRow): TicketRecord {
    return {
      ...row,
      branch: storedBranchSchema.parse(row.branch),
      owner: this.owners.ownerOf(row),
    };
  }

  // The owner of a ticket as its table names it: a new one, or a closed one claimed again (D19).
  ownerColumnsOf(owner: OwnerRef): OwnedRow {
    return this.owners.columnsOf(owner);
  }

  // A new ticket's row: its owner as the table names it.
  toCreateData(ticket: NewTicket, waiting: TicketWaiting): Prisma.TicketUncheckedCreateInput {
    const owned = this.owners.columnsOf(ticket.owner);
    return {
      tenantId: owned.tenantId,
      ownerId: owned.ownerId,
      projectId: ticket.projectId,
      key: ticket.key,
      slot: ticket.slot,
      status: ticket.status,
      summary: ticket.summary,
      pullRequestId: ticket.pullRequestId,
      branch: ticket.branch,
      waitingSince: waiting.waitingSince,
    };
  }

  // The ticket's key is the subject: the timeline of a Builder ticket reads by it.
  toStatusChanged({ id, tenantId, projectId, key, status }: TicketEventFacts): NewDomainEvent {
    return {
      subjectKey: key,
      tenantId,
      event: { name: 'TicketStatusChanged', payload: { ticketId: id, projectId, status } },
    };
  }

  toHeadCommitChanged(
    { id, tenantId, projectId, key }: TicketEventFacts,
    commit: string,
  ): NewDomainEvent {
    return {
      subjectKey: key,
      tenantId,
      event: { name: 'HeadCommitChanged', payload: { ticketId: id, projectId, commit } },
    };
  }

  toListing(row: TicketListingRow): TicketListing {
    const { project, runs, followUpRuns, builds, ...ticket } = row;
    const sessions = runs.map(({ run: { planTicket, ...run } }) => ({
      ...run,
      planId: planTicket?.planId ?? null,
    }));
    return {
      ...ticket,
      branch: storedBranchSchema.parse(ticket.branch),
      owner: this.owners.ownerOf(ticket),
      planId: this.planned.planOf(sessions),
      projectName: project.name,
      codeHost: project.codeHost,
      codeHostRepo: project.codeHostRepo,
      runs: sessions,
      lastFollowUp: followUpRuns[0] ?? null,
      headBuild: this.builds.foldHead(ticket.headCommit, builds),
    };
  }

  toSessions(row: TicketSessionsRow): TicketSessions {
    const { project, runs, followUpRuns, builds, ...ticket } = row;
    return {
      ...ticket,
      owner: this.owners.ownerOf(ticket),
      projectName: project.name,
      projectEnabled: project.enabled,
      codeHost: project.codeHost,
      codeHostRepo: project.codeHostRepo,
      sessions: [...runs.map((link) => link.run), ...followUpRuns],
      headBuild: this.builds.foldHead(ticket.headCommit, builds),
    };
  }

  toFollowed(row: FollowedRow): FollowedTicket {
    return {
      id: row.id,
      owner: this.owners.ownerOf(row),
      projectId: row.projectId,
      key: row.key,
      slot: row.slot,
      branch: storedBranchSchema.parse(row.branch),
      pullRequestId: row.pullRequestId,
      headCommit: row.headCommit,
      status: row.status,
      lastCommentSeen: row.lastCommentSeen,
      reviewCommentCursor: row.reviewCommentCursor,
      waitingSince: row.waitingSince,
      notes: row.notes,
      claimedAt: row.claimedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      codeHost: row.project.codeHost,
      codeHostRepo: row.project.codeHostRepo,
      projectEnabled: row.project.enabled,
      projectPresent: row.project.present,
      commentsFollowed: row.project.configurations.length > 0,
    };
  }

  // A ticket waiting for answers on its tracker, with its project's Tickets (D192).
  toWaiting(row: TicketSessionsRow): WaitingTicket {
    return {
      ticket: this.toSessions(row),
      trackerSite: {
        projectName: row.project.name,
        tickets:
          row.project.connectors
            .map(({ connector }) => ({
              connectorName: connector.name,
              tracker: storedTrackerSchema.parse(connector.tracker),
              builtIn: connector.builtIn,
              url: connector.url,
            }))
            .at(0) ?? null,
      },
    };
  }

  // The follow-up shown is the last one, while it is queued or running.
  toView(ticket: TicketListing, openHumanActions: number): TicketView {
    const activeFollowUp =
      ticket.lastFollowUp && this.sessions.hasActiveSession([ticket.lastFollowUp.status])
        ? ticket.lastFollowUp
        : null;
    return {
      id: ticket.id,
      projectId: ticket.projectId,
      projectName: ticket.projectName,
      codeHostRepo: ticket.codeHostRepo,
      key: ticket.key,
      summary: ticket.summary,
      planId: ticket.planId,
      slot: ticket.slot,
      branch: ticket.branch,
      pullRequestId: ticket.pullRequestId,
      pullRequestUrl: this.codeHosts.pullRequestUrlOf({
        codeHost: ticket.codeHost,
        repo: ticket.codeHostRepo,
        id: ticket.pullRequestId,
      }),
      status: ticket.status,
      lastCommentSeen: ticket.lastCommentSeen,
      notes: ticket.notes,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      runs: ticket.runs.length,
      costUsd: ticket.runs.reduce((sum, run) => sum + (run.costUsd ?? 0), 0),
      durationMs: ticket.runs.reduce((sum, run) => sum + (run.durationMs ?? 0), 0),
      openHumanActions,
      followUpRun: activeFollowUp && {
        ...activeFollowUp,
        kind: this.sessions.followUpKindOf({ status: ticket.status, headBuild: ticket.headBuild }),
      },
      resumeAs: this.sessions.resumeAsOf({
        status: ticket.status,
        headBuild: ticket.headBuild,
        sessions: [
          ...this.optional.listOf(activeFollowUp?.status),
          ...ticket.runs.map((run) => run.status),
        ],
      }),
    };
  }
  toTenant({ tenantId }: TicketTenantRow): TenantRef {
    return { tenantId };
  }
}
