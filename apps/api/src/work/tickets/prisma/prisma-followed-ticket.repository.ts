import type { RepositoryOnHost } from '../../../connectors/code-hosts/code-hosts.interface';
import { Injectable } from '@nestjs/common';
import { PrismaDomainEventWriter } from '../../../domain-events/prisma/prisma-domain-event.writer';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import type { TenantRef } from '../../../tenancy/tenancy.interface';
import { CLOSED_TICKET_STATUSES, KEPT_STATUSES } from '../../work.constants';
import type {
  FollowedTicket,
  HeadCommitUpdate,
  PullRequestFacts,
  SyncedTicketRef,
  TicketRecord,
  TicketRef,
  TicketSessions,
} from '../../work.interface';
import { FollowedTicketRepository } from '../followed-ticket.repository';
import {
  followedSelect,
  ticketEventSelect,
  TicketMapper,
  ticketSelect,
  ticketSessionsSelect,
} from '../ticket.mapper';
import { TicketWaitingUtils } from '../utils/ticket-waiting.utils';
import { TO_REVIEW, TO_SYNC, WAITING_FOR_ANSWERS } from './prisma-ticket.queries';

// The loops' share of the tickets' table: the organizations with work and the tickets each loop
// follows, the sync's writes on the ticket as it read it, the review cursor, and the open tickets
// with a branch on a repository of a code host (D136).
@Injectable()
export class PrismaFollowedTicketRepository extends FollowedTicketRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: TicketMapper,
    private readonly outbox: PrismaDomainEventWriter,
    private readonly waiting: TicketWaitingUtils,
  ) {
    super();
  }

  async openWithBranches(
    { tenantId }: TenantRef,
    { codeHost, repo }: RepositoryOnHost,
  ): Promise<TicketRecord[]> {
    const rows = await this.prisma.ticket.findMany({
      where: {
        tenantId,
        project: { codeHost, codeHostRepo: repo },
        branch: { not: null },
        status: { notIn: Array.from(CLOSED_TICKET_STATUSES) },
      },
      select: ticketSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async tenantsToSync(): Promise<TenantRef[]> {
    return this.tenantsWith(TO_SYNC);
  }

  async toSync({ tenantId }: TenantRef): Promise<FollowedTicket[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, ...TO_SYNC },
      select: followedSelect,
    });
    return rows.map((row) => this.mapper.toFollowed(row));
  }

  async toSyncOfKey({ tenantId }: TenantRef, { key }: TicketRef): Promise<FollowedTicket[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, key, ...TO_SYNC },
      select: followedSelect,
    });
    return rows.map((row) => this.mapper.toFollowed(row));
  }

  async tenantsToReview(): Promise<TenantRef[]> {
    return this.tenantsWith(TO_REVIEW);
  }

  async toReview({ tenantId }: TenantRef): Promise<FollowedTicket[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, ...TO_REVIEW },
      select: followedSelect,
    });
    return rows.map((row) => this.mapper.toFollowed(row));
  }

  async tenantsWaitingForAnswers(): Promise<TenantRef[]> {
    return this.tenantsWith(WAITING_FOR_ANSWERS);
  }

  async waitingForAnswers({ tenantId }: TenantRef): Promise<TicketSessions[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, ...WAITING_FOR_ANSWERS },
      select: ticketSessionsSelect,
    });
    return rows.map((row) => this.mapper.toSessions(row));
  }

  // A status the code host's facts write, announced when it was written, on the ticket as the sync
  // read it: its lifecycle and its status. A ticket cancelled from the Builder meanwhile
  // (KEPT_STATUSES), claimed again (a new claimedAt) or moved on by its resolver writes nothing.
  async recordPullRequest(
    { tenantId }: TenantRef,
    { id, claimedAt, status: read }: SyncedTicketRef,
    { pullRequestId, status }: PullRequestFacts,
  ): Promise<void> {
    await this.outbox.transaction(async (tx) => {
      const { count } = await tx.ticket.updateMany({
        where: { id, tenantId, claimedAt, status: read },
        data: { status, pullRequestId, ...this.waiting.waitingOf(status) },
      });
      const written = await tx.ticket.findMany({
        where: { id, tenantId },
        take: count,
        select: ticketEventSelect,
      });
      return { value: undefined, events: written.map((row) => this.mapper.toStatusChanged(row)) };
    });
  }

  // Matches only when the commit moved, so a sync that reads the same head announces nothing.
  async setHeadCommit(
    { tenantId }: TenantRef,
    { id, claimedAt, commit }: HeadCommitUpdate,
  ): Promise<void> {
    await this.outbox.transaction(async (tx) => {
      const { count } = await tx.ticket.updateMany({
        where: {
          id,
          tenantId,
          // A ticket cancelled from the Builder follows no head commit, and one claimed again
          // follows its new pull request: a sync that read it before writes nothing, as for its
          // status.
          claimedAt,
          status: { notIn: [...KEPT_STATUSES] },
          OR: [{ headCommit: null }, { headCommit: { not: commit } }],
        },
        data: { headCommit: commit },
      });
      const rows = await tx.ticket.findMany({
        where: { id },
        select: ticketEventSelect,
        take: count,
      });
      return {
        value: undefined,
        events: rows.map((row) => this.mapper.toHeadCommitChanged(row, commit)),
      };
    });
  }

  async setReviewCommentCursor({ tenantId }: TenantRef, id: string, cursor: string): Promise<void> {
    await this.prisma.ticket.update({
      where: { id, tenantId },
      data: { reviewCommentCursor: cursor },
    });
  }

  // The organizations with tickets a loop works on: one GROUP BY on the index that leads with the
  // status, as long as the work, never as the list of organizations.
  private async tenantsWith(where: Prisma.TicketWhereInput): Promise<TenantRef[]> {
    const groups = await this.prisma.ticket.groupBy({ by: ['tenantId'], where });
    return groups.map((group) => this.mapper.toTenant(group));
  }
}
