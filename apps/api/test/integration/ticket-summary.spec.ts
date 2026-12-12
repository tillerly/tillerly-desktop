import { ResolverTicketsUtils } from '../../src/work/tickets/utils/resolver-tickets.utils';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { TicketsService } from '../../src/work/tickets/tickets.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { ClosureRulesUtils } from '../../src/work/tickets/utils/closure-rules.utils';
import { TicketOwnershipUtils } from '../../src/work/tickets/utils/ticket-ownership.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import {
  createProject,
  migratedDatabase,
  type TestDatabase,
  developer,
  developerOwns,
} from './database';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The summary and the plan a Delivery ticket lists, from the session that claimed it, on a migrated
// PostgreSQL database: a planned session's claim records them, a claim of no planned session leaves
// them null, a session started for one ticket records nothing of another it claims, and a merged
// ticket claimed again keeps the summary it knows.
let db: TestDatabase;
let service: TicketsService;
let projectId: string;
let actorId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  const pages = new PaginationUtils();
  const planned = new PlannedTicketUtils(new TicketBranchUtils());
  const mapper = new TicketMapper(
    new TicketSessionsUtils(),
    new BuildStateUtils(),
    planned,
    new CodeHostsService([], new RepositoryUrlUtils()),
    new OwnerUtils(),
    new OptionalUtils(),
  );
  service = new TicketsService(
    new PrismaTicketRepository(
      db.prisma,
      mapper,
      pages,
      new PrismaErrorsUtils(),
      db.writer,
      new TicketEventsUtils(),
      new TicketWaitingUtils(),
      new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    ),
    new PrismaFollowedTicketRepository(db.prisma, mapper, db.writer, new TicketWaitingUtils()),
    new PrismaHumanActionRepository(
      db.prisma,
      new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
      pages,
      new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
      new PrismaErrorsUtils(),
      new OptionalUtils(),
      db.writer,
    ),
    mapper,
    {} as CodeHostsService,
    new ClosureRulesUtils(),
    planned,
    new TicketOwnershipUtils(),
    new OwnershipUtils(),
    new ResolverTicketsUtils(),
  );
  projectId = (await createProject(db.prisma)).id;
  actorId = (
    await db.prisma.actor.create({
      data: { type: 'resolver', name: 'Resolver', description: '' },
      select: { id: true },
    })
  ).id;
}, 60_000);

afterAll(() => db.close());

// A resolver session of the repository; started for a planned ticket when one is given. Each on a
// slot of its own: a slot holds one queued or running session of its own per project (the index).
let slots = 0;
const sessionOf = async (planTicketId: string | null = null) =>
  (
    await db.prisma.run.create({
      data: {
        ...developer,
        actorId,
        slot: (slots += 1),
        projectId,
        planTicketId,
        trigger: 'manual',
      },
      select: { id: true },
    })
  ).id;

// A plan with one published ticket of the repository, as Implement starts it.
const plannedTicket = async (key: string, title: string) => {
  const plan = await db.prisma.plan.create({
    data: { ...developerOwns, title: 'Checkout retries', status: 'published' },
    select: { id: true },
  });
  const ticket = await db.prisma.planTicket.create({
    data: {
      planId: plan.id,
      projectId,
      position: 1,
      type: 'story',
      title,
      impactedService: 'checkout',
      storyPoints: 3,
      description: 'As a buyer…',
      ticketKey: key,
    },
    select: { id: true },
  });
  return { planId: plan.id, planTicketId: ticket.id };
};

const listed = async (key: string) =>
  (await service.list(developer, { projectId })).items.find((ticket) => ticket.key === key);

describe('The summary and the plan a Delivery ticket lists, on a migrated PostgreSQL database', () => {
  test('Given a session started for a planned ticket, when it claims that ticket, then the ticket lists its summary and its plan', async () => {
    // given
    const { planId, planTicketId } = await plannedTicket('PAY-10', 'Show the fee at checkout');
    const runId = await sessionOf(planTicketId);

    // when
    await service.claim({
      owner: developer,
      projectId,
      key: 'PAY-10',
      slot: 1,
      runId,
      startedFor: {
        key: 'PAY-10',
        summary: 'Show the fee at checkout',
        type: 'story',
        branch: null,
        builderStartedAt: null,
      },
      tracker: null,
    });

    // then
    expect(await listed('PAY-10')).toMatchObject({
      summary: 'Show the fee at checkout',
      planId,
    });
  });

  test('Given a ticket claimed before the summary was stored, by no planned session, when it is listed, then its summary and its plan are null', async () => {
    // given: the row as a claim from before left it
    const runId = await sessionOf();
    await db.prisma.ticket.create({
      data: { ...developerOwns, projectId, key: 'PAY-11', slot: 1, status: 'in_progress' },
    });

    // when
    await service.claim({
      owner: developer,
      projectId,
      key: 'PAY-11',
      slot: 1,
      runId,
      startedFor: null,
      tracker: null,
    });

    // then
    expect(await listed('PAY-11')).toMatchObject({ summary: null, planId: null });
  });

  test('Given a session started for one ticket, when it claims another, then nothing is recorded of the other', async () => {
    // given
    const runId = await sessionOf();

    // when
    await service.claim({
      owner: developer,
      projectId,
      key: 'PAY-12',
      slot: 1,
      runId,
      startedFor: {
        key: 'PAY-99',
        summary: 'Another ticket',
        type: 'story',
        branch: null,
        builderStartedAt: null,
      },
      tracker: null,
    });

    // then
    expect((await listed('PAY-12'))?.summary).toBeNull();
  });

  test('Given a merged ticket, when a session started for it claims it again, then the summary is the one it knows, and a claim that knows none keeps it', async () => {
    // given
    const first = await sessionOf();
    await service.claim({
      owner: developer,
      projectId,
      key: 'PAY-13',
      slot: 1,
      runId: first,
      startedFor: {
        key: 'PAY-13',
        summary: 'Refund wording',
        type: 'story',
        branch: null,
        builderStartedAt: null,
      },
      tracker: null,
    });
    const id = (await listed('PAY-13'))?.id ?? '';

    // when
    await service.updateByUser(developer, id, { status: 'merged' });
    await service.claim({
      owner: developer,
      projectId,
      key: 'PAY-13',
      slot: 1,
      runId: await sessionOf(),
      startedFor: {
        key: 'PAY-13',
        summary: 'Refund wording, revised',
        type: 'story',
        branch: null,
        builderStartedAt: null,
      },
      tracker: null,
    });
    const revised = (await listed('PAY-13'))?.summary;
    await service.updateByUser(developer, id, { status: 'declined' });
    await service.claim({
      owner: developer,
      projectId,
      key: 'PAY-13',
      slot: 1,
      runId: first,
      startedFor: null,
      tracker: null,
    });

    // then
    expect(revised).toBe('Refund wording, revised');
    expect(await listed('PAY-13')).toMatchObject({
      status: 'in_progress',
      summary: 'Refund wording, revised',
    });
  });
});
