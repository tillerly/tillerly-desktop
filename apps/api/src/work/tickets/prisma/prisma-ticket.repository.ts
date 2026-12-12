import { Injectable } from '@nestjs/common';
import { PrismaDomainEventWriter } from '../../../domain-events/prisma/prisma-domain-event.writer';
import type { NewDomainEvent } from '../../../domain-events/domain-events.interface';
import type { DomainEventTransaction } from '../../../domain-events/prisma/prisma-domain-event.types';
import { PaginationUtils } from '../../../common/utils/pagination.utils';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaTransactions } from '../../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../../prisma/utils/prisma-errors.utils';
import {
  followedSelect,
  ticketEventSelect,
  TicketMapper,
  ticketListingSelect,
  ticketSelect,
  ticketSessionsSelect,
} from '../ticket.mapper';
import { TicketRepository } from '../ticket.repository';
import { ONE_OPEN_TICKET_PER_BRANCH } from './prisma-ticket.queries';
import type { DomainError } from '../../../common/domain-error';
import { TicketBranchHeld, TicketBranchTaken } from '../../work.errors';
import {
  CANCEL_SPARED_STATUSES,
  CLOSED_TICKET_STATUSES,
  KEPT_STATUSES,
  NO_START,
  REOPENED_STATUSES,
} from '../../work.constants';
import type {
  FollowedTicket,
  NewTicket,
  OwnTicketRef,
  ResolverTickets,
  TicketFilter,
  TicketListing,
  TicketReassignment,
  TicketReclaim,
  TicketRecord,
  TicketRef,
  TicketSessions,
} from '../../work.interface';
import type { PageSlice } from '../../../common/common.interface';
import type { TicketPatch, UserTicketPatchBody } from '../../work.types';
import { TicketEventsUtils } from '../utils/ticket-events.utils';
import { TicketWaitingUtils } from '../utils/ticket-waiting.utils';
import type { OwnerRef, TenantRef } from '../../../tenancy/tenancy.interface';

// The resolvers' tickets on PostgreSQL (`tickets`, `runs_tickets`): the conditional re-claim, the
// insert that answers `null` on the unique `(tenant_id, key)`, the owner's write with the owner in
// its `where`, the cancel, a plan's open tickets moved to another member; every write of a status
// announced `TicketStatusChanged` in its transaction, its `waitingSince` written beside it.
@Injectable()
export class PrismaTicketRepository extends TicketRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: TicketMapper,
    private readonly pages: PaginationUtils,
    private readonly errors: PrismaErrorsUtils,
    private readonly outbox: PrismaDomainEventWriter,
    private readonly events: TicketEventsUtils,
    private readonly waiting: TicketWaitingUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async page(
    { tenantId, memberId }: OwnerRef,
    filter: TicketFilter,
  ): Promise<PageSlice<TicketListing>> {
    const rows = await this.prisma.ticket.findMany({
      where: {
        tenantId,
        ownerId: memberId,
        projectId: filter.projectId,
        slot: filter.slot,
        status: filter.status ?? (filter.open ? { notIn: [...CLOSED_TICKET_STATUSES] } : undefined),
      },
      select: ticketListingSelect,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      ...this.pages.args(filter),
    });
    const page = this.pages.pageOf(rows, filter);
    return { rows: page.rows.map((row) => this.mapper.toListing(row)), next: page.next };
  }

  async findListing({ tenantId }: TenantRef, id: string): Promise<TicketListing | null> {
    const row = await this.prisma.ticket.findUnique({
      where: { id, tenantId },
      select: ticketListingSelect,
    });
    return row && this.mapper.toListing(row);
  }

  // A tracker ticket has one row in the organization (D61), whichever member's project holds it.
  async findByKey({ tenantId }: TenantRef, { key }: TicketRef): Promise<TicketRecord | null> {
    const row = await this.prisma.ticket.findUnique({
      where: { tenantId_key: { tenantId, key } },
      select: ticketSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async keyOnBranch({ tenantId }: TenantRef, branch: string): Promise<string | null> {
    const row = await this.prisma.ticket.findFirst({
      where: { tenantId, branch, status: { notIn: Array.from(CLOSED_TICKET_STATUSES) } },
      select: { key: true },
    });
    return row?.key ?? null;
  }

  async findFollowed({ tenantId }: TenantRef, { key }: TicketRef): Promise<FollowedTicket | null> {
    const row = await this.prisma.ticket.findUnique({
      where: { tenantId_key: { tenantId, key } },
      select: followedSelect,
    });
    return row && this.mapper.toFollowed(row);
  }

  async findSessions({ tenantId }: TenantRef, id: string): Promise<TicketSessions | null> {
    const row = await this.prisma.ticket.findUnique({
      where: { id, tenantId },
      select: ticketSessionsSelect,
    });
    return row && this.mapper.toSessions(row);
  }

  // Sorted in memory, as when the database was SQLite (999 values at most): with an ORDER BY, Prisma
  // does not split a long list of keys, and the Builder lists up to 1,000 tickets per site.
  async sessionsByKeys(
    { tenantId }: TenantRef,
    keys: readonly string[],
  ): Promise<TicketSessions[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, key: { in: [...keys] } },
      select: ticketSessionsSelect,
    });
    return rows
      .map((row) => this.mapper.toSessions(row))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async openOfKeys(owner: OwnerRef, keys: readonly string[]): Promise<TicketRecord[]> {
    const rows = await this.transactions.client().ticket.findMany({
      where: { ...this.openOf(owner), key: { in: [...keys] } },
      select: ticketSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async countOpen({ tenantId, memberId }: OwnerRef): Promise<number> {
    return this.transactions.client().ticket.count({
      where: { tenantId, ownerId: memberId, status: { notIn: [...CLOSED_TICKET_STATUSES] } },
    });
  }

  async ownersOf({ tenantId }: TenantRef, ids: readonly string[]): Promise<Map<string, string>> {
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, id: { in: Array.from(ids) } },
      select: { id: true, ownerId: true },
    });
    return new Map(rows.map((row) => [row.id, row.ownerId]));
  }

  // Each write holds what it moves: the tickets still the old owner's and not settled, by project;
  // then the ones now the new owner's, each on its resolver.
  async reassign({ from, to, projectIds, slots }: TicketReassignment): Promise<void> {
    const db = this.transactions.client();
    const ids = [...slots.keys()];
    for (const [projectId, movedTo] of projectIds) {
      await db.ticket.updateMany({
        where: { ...this.openOf(from), id: { in: ids }, projectId },
        data: { ownerId: to.memberId, projectId: movedTo },
      });
    }
    for (const [id, slot] of slots) {
      await db.ticket.updateMany({ where: { ...this.openOf(to), id }, data: { slot } });
    }
  }

  async byKeys({ tenantId }: TenantRef, keys: readonly string[]): Promise<TicketRecord[]> {
    if (keys.length === 0) {
      return [];
    }
    const rows = await this.prisma.ticket.findMany({
      where: { tenantId, key: { in: [...keys] } },
      select: ticketSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  // A summary the claiming session does not know leaves the stored one (undefined: not written).
  async reclaimClosed({
    projectId,
    key,
    slot,
    summary,
    owner,
    builderStartedAt,
    branch,
  }: TicketReclaim): Promise<number> {
    const status = 'in_progress';
    const reclaim = this.outbox.transaction(async (tx) => {
      const { count } = await tx.ticket.updateMany({
        // By its key in the organization (D61): reclaimed, it moves to the claiming session's
        // project, as to its owner.
        where: {
          key,
          tenantId: owner.tenantId,
          // A cancelled ticket only for a new start from the Builder made after the cancel (the
          // epoch: no start, which no cancel precedes).
          OR: [
            { status: { in: [...REOPENED_STATUSES] } },
            { status: { in: [...KEPT_STATUSES] }, updatedAt: { lt: builderStartedAt ?? NO_START } },
          ],
        },
        data: {
          ...this.mapper.ownerColumnsOf(owner),
          projectId,
          slot,
          status,
          claimedAt: new Date(),
          summary: summary ?? undefined,
          // A claim that names no branch — not its session's ticket — keeps the one it had.
          branch: branch ?? undefined,
          pullRequestId: null,
          headCommit: null,
          lastCommentSeen: null,
          notes: null,
          ...this.waiting.waitingOf(status),
        },
      });
      return {
        value: count,
        events: await this.statusEvents(
          tx,
          { projectId, key },
          this.events.statusAnnounced(count, status),
        ),
      };
    });
    return reclaim.catch((error: unknown) =>
      this.branchCollisionOf(error, () => new TicketBranchHeld(branch ?? '')),
    );
  }

  // By its key in the organization (D61), on whichever of the owner's projects it is held.
  async cancelOpen({ tenantId, memberId }: OwnerRef, { key }: TicketRef): Promise<void> {
    const status = 'cancelled';
    await this.outbox.transaction(async (tx) => {
      const { count } = await tx.ticket.updateMany({
        where: {
          tenantId,
          key,
          ownerId: memberId,
          status: { notIn: [...CANCEL_SPARED_STATUSES] },
        },
        data: { status, ...this.waiting.waitingOf(status) },
      });
      return {
        value: undefined,
        events: await this.statusEvents(
          tx,
          { tenantId, key },
          this.events.statusAnnounced(count, status),
        ),
      };
    });
  }

  // The unique (organization, key) refuses a second ticket, whichever member's project it would be
  // on (D61): its collision is read once the transaction rolled back.
  async create(ticket: NewTicket): Promise<TicketRecord | null> {
    return this.outbox
      .transaction(async (tx) => {
        const row = await tx.ticket.create({
          data: this.mapper.toCreateData(ticket, this.waiting.waitingOf(ticket.status)),
          select: ticketSelect,
        });
        return { value: this.mapper.toRecord(row), events: [this.mapper.toStatusChanged(row)] };
      })
      .catch((error: unknown) => this.keyCollisionOf(error, ticket));
  }

  // The key's ticket already there (D61) is no ticket created: the claim reads it then — whichever of
  // its two unique indexes PostgreSQL named, since that ticket may hold the same branch. With no
  // ticket of the key, a collision is another ticket's branch, else the write's own failure.
  private async keyCollisionOf(error: unknown, ticket: NewTicket): Promise<null> {
    const keyTaken =
      this.errors.isUniqueViolation(error) &&
      (await this.prisma.ticket.count({
        where: { tenantId: ticket.owner.tenantId, key: ticket.key },
      })) > 0;
    return keyTaken
      ? null
      : this.branchCollisionOf(error, () => new TicketBranchHeld(ticket.branch ?? ''));
  }

  // A write another open ticket's branch refused (tickets_one_open_per_branch, D136) is the refusal
  // its statement names; any other failure is the write's own.
  private branchCollisionOf(error: unknown, refusal: () => DomainError): Promise<never> {
    return Promise.reject(
      this.errors.isUniqueViolationOf(error, ONE_OPEN_TICKET_PER_BRANCH) ? refusal() : error,
    );
  }

  // Ownership is in the write: the member's resolver of the slot, on the member's project.
  async changeOwn(
    { tenantId, memberId }: OwnerRef,
    { projectId, key, slot }: OwnTicketRef,
    patch: TicketPatch,
  ): Promise<number> {
    // A closed ticket set open again collides with another open ticket on its branch (D136).
    const changed = this.outbox.transaction(async (tx) => {
      const { count } = await tx.ticket.updateMany({
        where: {
          projectId,
          key,
          slot,
          tenantId,
          ownerId: memberId,
          status: { notIn: [...KEPT_STATUSES] },
        },
        data: { ...patch, ...this.waiting.patchOf(patch.status) },
      });
      return {
        value: count,
        events: await this.statusEvents(
          tx,
          { projectId, key, slot },
          this.events.statusAnnounced(count, patch.status),
        ),
      };
    });
    return changed.catch((error: unknown) =>
      this.branchCollisionOf(error, () => new TicketBranchTaken(key)),
    );
  }

  async change(
    { tenantId, memberId }: OwnerRef,
    id: string,
    patch: UserTicketPatchBody,
  ): Promise<number> {
    // A closed ticket set open again collides with another open ticket on its branch (D136).
    const changed = this.outbox.transaction(async (tx) => {
      const { count } = await tx.ticket.updateMany({
        where: { id, tenantId, ownerId: memberId },
        data: { ...patch, ...this.waiting.patchOf(patch.status) },
      });
      return {
        value: count,
        events: await this.statusEvents(
          tx,
          { id },
          this.events.statusAnnounced(count, patch.status),
        ),
      };
    });
    return changed.catch((error: unknown) =>
      this.branchCollisionOf(error, () => new TicketBranchTaken('This ticket')),
    );
  }

  async delete({ tenantId, memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.ticket.deleteMany({
      where: { id, tenantId, ownerId: memberId },
    });
    return count;
  }

  async linkRun(runId: string, ticketId: string): Promise<void> {
    await this.prisma.runTicket.upsert({
      where: { runId_ticketId: { runId, ticketId } },
      create: { runId, ticketId },
      update: {},
    });
  }

  async forResolver(
    { tenantId, memberId }: OwnerRef,
    projectId: string,
    slot: number,
    closedSince: Date,
  ): Promise<ResolverTickets> {
    const [open, closed] = await Promise.all([
      this.prisma.ticket.findMany({
        where: {
          tenantId,
          ownerId: memberId,
          projectId,
          status: { notIn: [...CLOSED_TICKET_STATUSES] },
        },
        select: ticketSelect,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.ticket.findMany({
        where: {
          tenantId,
          ownerId: memberId,
          projectId,
          slot,
          status: { in: [...CLOSED_TICKET_STATUSES] },
          updatedAt: { gte: closedSince },
        },
        select: ticketSelect,
      }),
    ]);
    return {
      open: open.map((row) => this.mapper.toRecord(row)),
      recentlyClosed: closed.map((row) => this.mapper.toRecord(row)),
    };
  }

  // TicketStatusChanged for the tickets a write just changed, read in its transaction: `take` is
  // how many it changed, none when it set no status.
  private async statusEvents(
    tx: DomainEventTransaction,
    where: Prisma.TicketWhereInput,
    take: number,
  ): Promise<NewDomainEvent[]> {
    const rows = await tx.ticket.findMany({ where, select: ticketEventSelect, take });
    return rows.map((row) => this.mapper.toStatusChanged(row));
  }

  // The member's tickets neither merged nor cancelled: a declined one is still its Builder ticket's,
  // which its cancel turns cancelled.
  private openOf({ tenantId, memberId }: OwnerRef): Prisma.TicketWhereInput {
    return { tenantId, ownerId: memberId, status: { notIn: [...CANCEL_SPARED_STATUSES] } };
  }
}
