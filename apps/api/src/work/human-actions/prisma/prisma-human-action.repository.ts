import type { ActorType } from '../../../actors/actors.types';
import { Injectable } from '@nestjs/common';
import type { PageSlice } from '../../../common/common.interface';
import { PaginationUtils } from '../../../common/utils/pagination.utils';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaTransactions } from '../../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../../prisma/utils/prisma-errors.utils';
import { PrismaDomainEventWriter } from '../../../domain-events/prisma/prisma-domain-event.writer';
import { ONE_OPEN_HUMAN_ACTION } from '../human-actions.constants';
import {
  answeredActionSelect,
  askedActionSelect,
  HumanActionMapper,
  humanActionSelect,
  stopQuestionsSelect,
} from '../human-action.mapper';
import { HumanActionRepository } from '../human-action.repository';
import type {
  AddHumanActionInput,
  AddHumanActionResult,
  HumanActionFilter,
  HumanActionKey,
  HumanActionReassignment,
  OpenActionsQuery,
} from '../human-actions.interface';
import type { TicketRef } from '../../work.interface';
import type { OwnerRef, TenantRef } from '../../../tenancy/tenancy.interface';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type { QuestionAnswer } from '../../../plans/plans.types';
import type { AskedHumanAction, TicketAnswers } from '../../stops/stops.interface';
import type { HumanActionRow } from './prisma-human-action.types';
import type { HumanActionView } from '../human-actions.types';
import type { SessionStopView } from '../../stops/stops.types';

// The items a session that stopped or failed left (D159): it says what it tried, or how it failed.
const STOP_LEFT: Prisma.HumanActionWhereInput[] = [
  { tried: { not: null } },
  { failureKind: { not: null } },
];

// The human actions on PostgreSQL (`human_actions`, and a stopped session's
// `human_action_questions` and `human_action_question_options`, D159): an item added in the
// transaction open in the call and announced there (`HumanActionOpened`, D158), its collision with
// `human_actions_one_open` read as the item already open; the open and done lists, the counts, the
// moves of Reassign, the answers written held by the owner and not done.
@Injectable()
export class PrismaHumanActionRepository extends HumanActionRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: HumanActionMapper,
    private readonly pages: PaginationUtils,
    private readonly transactions: PrismaTransactions,
    private readonly errors: PrismaErrorsUtils,
    private readonly optional: OptionalUtils,
    private readonly outbox: PrismaDomainEventWriter,
  ) {
    super();
  }

  async listOpen(owner: OwnerRef, filter: HumanActionFilter): Promise<HumanActionView[]> {
    const rows = await this.prisma.humanAction.findMany({
      where: this.whereOf(owner, filter),
      select: humanActionSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return this.viewsOf(owner, rows);
  }

  async openOfKeys(owner: OwnerRef, keys: readonly string[]): Promise<HumanActionView[]> {
    const rows = await this.transactions.client().humanAction.findMany({
      where: this.openOfKeysWhere(owner, keys),
      select: humanActionSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return this.viewsOf(owner, rows);
  }

  async reassign({ from, to, projectIds, keys, slots }: HumanActionReassignment): Promise<void> {
    const db = this.transactions.client();
    for (const [ticketKey, slot] of slots) {
      await db.humanAction.updateMany({
        where: { ...this.openOfKeysWhere(from, [ticketKey]), actorType: 'resolver' },
        data: { slot },
      });
    }
    for (const [projectId, movedTo] of projectIds) {
      await db.humanAction.updateMany({
        where: { ...this.openOfKeysWhere(from, keys), projectId },
        data: { memberId: to.memberId, projectId: movedTo },
      });
    }
  }

  async pageDone(owner: OwnerRef, filter: HumanActionFilter): Promise<PageSlice<HumanActionView>> {
    const rows = await this.prisma.humanAction.findMany({
      where: this.whereOf(owner, filter),
      select: humanActionSelect,
      // A done action with no time last: PostgreSQL puts NULLs first in a descending order.
      orderBy: [{ doneAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
      ...this.pages.args(filter),
    });
    const page = this.pages.pageOf(rows, filter);
    return { rows: await this.viewsOf(owner, page.rows), next: page.next };
  }

  async findOpen(
    tenant: TenantRef,
    { projectId, ticketKey, message }: HumanActionKey,
  ): Promise<HumanActionView | null> {
    const row = await this.transactions.client().humanAction.findFirst({
      where: { tenantId: tenant.tenantId, projectId, ticketKey, message, done: false },
      select: humanActionSelect,
    });
    return this.viewOf(tenant, row);
  }

  // The insert is a part of the transaction open in the call, if any, and announces the item opened
  // (HumanActionOpened, D158) in it: its collision with the item already open
  // (human_actions_one_open) is read back as that item, which another write committed and announced.
  async add(input: AddHumanActionInput): Promise<AddHumanActionResult> {
    return this.outbox
      .transaction(async () => {
        const action = await this.insert(input);
        return { value: action, events: [this.mapper.toOpened(action, input.owner)] };
      })
      .then((action) => ({ created: true, action }))
      .catch(async (error: unknown) => {
        const existing = this.errors.isUniqueViolationOf(error, ONE_OPEN_HUMAN_ACTION)
          ? await this.findOpen(input.owner, this.mapper.toKey(input))
          : null;
        return existing ? { created: false, action: existing } : Promise.reject(error);
      });
  }

  private async insert(input: AddHumanActionInput): Promise<HumanActionView> {
    const row = await this.transactions.client().humanAction.create({
      data: {
        tenantId: input.owner.tenantId,
        memberId: input.owner.memberId,
        projectId: input.projectId,
        actorType: input.actorType,
        slot: input.slot,
        ticketKey: input.ticketKey ?? null,
        pullRequestId: input.pullRequestId ?? null,
        runId: input.runId ?? null,
        message: input.message,
        tried: input.tried ?? null,
        failureKind: input.failureKind ?? null,
        questions: { create: this.mapper.toQuestionsData(input.questions ?? []) },
      },
      select: humanActionSelect,
    });
    const tickets = await this.ticketIdsOf(input.owner, this.optional.listOf(row.ticketKey));
    return this.mapper.toView(row, tickets.get(row.ticketKey ?? '') ?? null);
  }

  async setDone(
    { tenantId, memberId }: OwnerRef,
    id: string,
    done: boolean,
    at: Date,
  ): Promise<number> {
    const { count } = await this.prisma.humanAction.updateMany({
      where: { id, tenantId, memberId },
      data: { done, doneAt: done ? at : null },
    });
    return count;
  }

  async findOwner({ tenantId }: TenantRef, id: string): Promise<string | null> {
    const row = await this.prisma.humanAction.findUnique({
      where: { id, tenantId },
      select: { memberId: true },
    });
    return row?.memberId ?? null;
  }

  async findView(tenant: TenantRef, id: string): Promise<HumanActionView | null> {
    const row = await this.prisma.humanAction.findUnique({
      where: { id, tenantId: tenant.tenantId },
      select: humanActionSelect,
    });
    return this.viewOf(tenant, row);
  }

  async findAsked({ tenantId }: TenantRef, id: string): Promise<AskedHumanAction | null> {
    const row = await this.prisma.humanAction.findUnique({
      where: { id, tenantId },
      select: askedActionSelect,
    });
    return row && this.mapper.toAsked(row);
  }

  // Done with its answers in one transaction, held by its owner and by "not done": an answer that
  // lost the race to another, or to Mark as done, writes nothing (0).
  async answer(
    { tenantId, memberId }: OwnerRef,
    id: string,
    answers: readonly QuestionAnswer[],
    at: Date,
  ): Promise<number> {
    return this.transactions.run(async () => {
      const db = this.transactions.client();
      const { count } = await db.humanAction.updateMany({
        where: { id, tenantId, memberId, done: false },
        data: { done: true, doneAt: at },
      });
      // Each answer held by the write above: a question of an item this call did not make done stays
      // as it was.
      for (const { questionId, answer } of answers) {
        await db.humanActionQuestion.updateMany({
          where: {
            id: questionId,
            humanActionId: id,
            answer: null,
            humanAction: { memberId, done: true, doneAt: at },
          },
          data: { answer, answeredAt: at },
        });
      }
      return count;
    });
  }

  // The questions last answered on each of these tickets of the resolver: what its resumption reads.
  async answersOf(
    { tenantId, memberId }: OwnerRef,
    projectId: string,
    keys: readonly string[],
  ): Promise<TicketAnswers[]> {
    const rows = await this.prisma.humanAction.findMany({
      where: {
        tenantId,
        memberId,
        projectId,
        ticketKey: { in: Array.from(keys) },
        done: true,
        questions: { some: { answer: { not: null } } },
      },
      select: answeredActionSelect,
      orderBy: [{ doneAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
    });
    const latest = new Map(
      rows.reverse().map((row) => [row.ticketKey, this.mapper.toTicketAnswers(row)]),
    );
    return Array.from(latest.values());
  }

  // Why a session stopped or failed, from the human action it left (D159).
  async stopOfRun(tenant: TenantRef, runId: string): Promise<SessionStopView | null> {
    const row = await this.prisma.humanAction.findFirst({
      where: {
        tenantId: tenant.tenantId,
        runId,
        OR: STOP_LEFT,
      },
      select: {
        id: true,
        done: true,
        ticketKey: true,
        tried: true,
        failureKind: true,
        questions: stopQuestionsSelect,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const tickets = await this.ticketIdsOf(tenant, this.optional.listOf(row?.ticketKey));
    return row && this.mapper.toStop(row, tickets.get(row.ticketKey ?? '') ?? null);
  }

  async closeOpenPullRequest(
    { tenantId }: TenantRef,
    { projectId, key }: TicketRef,
    at: Date,
    messagePrefix: string,
  ): Promise<void> {
    await this.prisma.humanAction.updateMany({
      where: {
        tenantId,
        projectId,
        ticketKey: key,
        done: false,
        // Whatever the case the agent wrote it in: PostgreSQL compares text case-sensitively.
        message: { startsWith: messagePrefix, mode: 'insensitive' },
      },
      data: { done: true, doneAt: at },
    });
  }

  async closeOpenStops({ tenantId }: TenantRef, { key }: TicketRef, at: Date): Promise<void> {
    await this.transactions.client().humanAction.updateMany({
      where: { tenantId, ticketKey: key, done: false, OR: STOP_LEFT },
      data: { done: true, doneAt: at },
    });
  }

  async closeOpenOfActor(
    { tenantId }: TenantRef,
    { key }: TicketRef,
    actorType: ActorType,
    at: Date,
  ): Promise<void> {
    await this.prisma.humanAction.updateMany({
      where: { tenantId, ticketKey: key, actorType, done: false },
      data: { done: true, doneAt: at },
    });
  }

  async closeOwnOpenOfActor(
    { tenantId, memberId }: OwnerRef,
    { key }: TicketRef,
    actorType: ActorType,
    at: Date,
  ): Promise<void> {
    await this.prisma.humanAction.updateMany({
      where: { tenantId, memberId, ticketKey: key, actorType, done: false },
      data: { done: true, doneAt: at },
    });
  }

  async countOpen(
    { tenantId, memberId }: OwnerRef,
    { actorType, slot }: OpenActionsQuery,
  ): Promise<number> {
    return this.transactions.client().humanAction.count({
      where: { tenantId, memberId, actorType, slot, done: false },
    });
  }

  async openCountsByTicket(
    { tenantId }: TenantRef,
    keys: readonly string[],
  ): Promise<Map<string, number>> {
    if (keys.length === 0) {
      return new Map();
    }
    const groups = await this.prisma.humanAction.groupBy({
      by: ['projectId', 'ticketKey'],
      where: { tenantId, done: false, ticketKey: { in: [...new Set(keys)] } },
      _count: true,
    });
    return new Map(groups.map((group) => [`${group.projectId}:${group.ticketKey}`, group._count]));
  }

  async countsByKey(
    { tenantId }: TenantRef,
    keys: readonly string[],
  ): Promise<Map<string, number>> {
    const groups = await this.prisma.humanAction.groupBy({
      by: ['ticketKey'],
      where: { tenantId, ticketKey: { in: Array.from(keys) } },
      _count: true,
    });
    return new Map(groups.map((group) => [group.ticketKey ?? '', group._count]));
  }

  private whereOf(
    { tenantId, memberId }: OwnerRef,
    filter: HumanActionFilter,
  ): Prisma.HumanActionWhereInput {
    return {
      tenantId,
      memberId,
      done: filter.done,
      projectId: filter.projectId,
      actorType: filter.actorType,
      slot: filter.slot,
    };
  }

  private async viewOf(
    tenant: TenantRef,
    row: HumanActionRow | null,
  ): Promise<HumanActionView | null> {
    const views = await this.viewsOf(tenant, this.optional.listOf(row));
    return views[0] ?? null;
  }

  // The views of the items, each with the tracked ticket of its key when a session stopped on it:
  // one statement for the list (D122).
  private async viewsOf(
    tenant: TenantRef,
    rows: readonly HumanActionRow[],
  ): Promise<HumanActionView[]> {
    const tickets = await this.ticketIdsOf(
      tenant,
      rows
        .filter((row) => row.tried !== null || row.failureKind !== null)
        .flatMap((row) => this.optional.listOf(row.ticketKey)),
    );
    return rows.map((row) => this.mapper.toView(row, tickets.get(row.ticketKey ?? '') ?? null));
  }

  private async ticketIdsOf(
    { tenantId }: TenantRef,
    keys: readonly string[],
  ): Promise<Map<string, string>> {
    const rows =
      keys.length === 0
        ? []
        : await this.transactions.client().ticket.findMany({
            where: { tenantId, key: { in: Array.from(new Set(keys)) } },
            select: { id: true, key: true },
          });
    return new Map(rows.map((row) => [row.key, row.id]));
  }

  // The member's items not done of these tickets' keys.
  private openOfKeysWhere(
    { tenantId, memberId }: OwnerRef,
    keys: readonly string[],
  ): Prisma.HumanActionWhereInput {
    return { tenantId, memberId, done: false, ticketKey: { in: [...keys] } };
  }
}
