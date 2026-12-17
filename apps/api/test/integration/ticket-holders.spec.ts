import { ResolverTicketsUtils } from '../../src/work/tickets/utils/resolver-tickets.utils';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { TicketsService } from '../../src/work/tickets/tickets.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { ClosureRulesUtils } from '../../src/work/tickets/utils/closure-rules.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketOwnershipUtils } from '../../src/work/tickets/utils/ticket-ownership.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import {
  addMember,
  createProject,
  developer,
  migratedDatabase,
  type TestDatabase,
} from './database';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// Two members of one organization, each with their own project of the same repository (D48): the
// tracker ticket is one, and one member's resolver holds it at a time (D61).
let db: TestDatabase;
let service: TicketsService;
let grace: OwnerRef;
let developerProject: string;
let graceProject: string;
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
  grace = {
    tenantId: developer.tenantId,
    memberId: await addMember(db.prisma, 'grace'),
  };
  developerProject = (await createProject(db.prisma)).id;
  graceProject = (
    await db.prisma.project.create({
      data: {
        tenantId: grace.tenantId,
        memberId: grace.memberId,
        name: 'checkout',
        path: '/repos/grace/checkout',
        remoteUrl: 'git@bitbucket.org:acme/checkout.git',
        codeHost: 'bitbucket',
        codeHostRepo: 'acme/checkout',
      },
      select: { id: true },
    })
  ).id;
  actorId = (
    await db.prisma.actor.create({
      data: { type: 'resolver', name: 'Resolver', description: '' },
      select: { id: true },
    })
  ).id;
}, 60_000);

afterAll(() => db.close());

// A resolver session of the member's resolver 1, on their project.
const sessionOf = async (owner: OwnerRef, projectId: string) =>
  (
    await db.prisma.run.create({
      data: { ...owner, actorId, slot: 1, projectId, trigger: 'manual', status: 'succeeded' },
      select: { id: true },
    })
  ).id;

const claimBy = async (owner: OwnerRef, projectId: string, key: string) =>
  service.claim({
    projectId,
    key,
    slot: 1,
    runId: await sessionOf(owner, projectId),
    startedFor: null,
    tracker: null,
    owner,
  });

const rowsOf = (key: string) =>
  db.prisma.ticket.findMany({ where: { key }, select: { ownerId: true, projectId: true } });

describe('One holder per tracker ticket in the organization (D61), on a migrated PostgreSQL database', () => {
  test("Given the first member's resolver 1 holds a ticket, when Grace's resolver 1 claims it on her own project of the same repository, then she is told it is held: one row, the first member's", async () => {
    expect(await claimBy(developer, developerProject, 'PAY-61')).toMatchObject({ claimed: true });

    // The same slot number, another member: before D61's check, the number alone said "yours".
    expect(await claimBy(grace, graceProject, 'PAY-61')).toEqual({
      claimed: false,
      heldBy: "another member's resolver 1",
    });
    expect(await rowsOf('PAY-61')).toEqual([
      { ownerId: developer.memberId, projectId: developerProject },
    ]);
  });

  test("Given the first member holds a ticket, when Grace's resolver 1 changes it, then the write matches nothing and she is refused; the ticket is as it was", async () => {
    await claimBy(developer, developerProject, 'PAY-62');

    await expect(
      service.updateOwn({
        projectId: graceProject,
        key: 'PAY-62',
        slot: 1,
        runId: await sessionOf(grace, graceProject),
        owner: grace,
        patch: { status: 'needs_human' },
      }),
    ).rejects.toMatchObject({ code: 'TICKET_HELD_BY_ANOTHER' });
    expect(
      await db.prisma.ticket.findFirstOrThrow({
        where: { key: 'PAY-62' },
        select: { status: true },
      }),
    ).toEqual({ status: 'in_progress' });
  });

  test("Given the first member's ticket was merged and came back to To Do, when Grace's resolver claims it, then it is hers, on her own project — one row still", async () => {
    await claimBy(developer, developerProject, 'PAY-63');
    await db.prisma.ticket.updateMany({ where: { key: 'PAY-63' }, data: { status: 'merged' } });

    expect(await claimBy(grace, graceProject, 'PAY-63')).toMatchObject({ claimed: true });
    expect(await rowsOf('PAY-63')).toEqual([{ ownerId: grace.memberId, projectId: graceProject }]);
  });

  test("Given the first member's resolver 1 holds a ticket on one of their projects, when their resolver 1 on another project of the same tracker claims it, then it is not theirs there: told where it is held, and its change is refused", async () => {
    const web = (
      await db.prisma.project.create({
        data: {
          tenantId: developer.tenantId,
          memberId: developer.memberId,
          name: 'web',
          path: '/repos/web',
          codeHost: 'bitbucket',
          codeHostRepo: 'acme/web',
        },
        select: { id: true },
      })
    ).id;
    await claimBy(developer, developerProject, 'PAY-65');

    expect(await claimBy(developer, web, 'PAY-65')).toEqual({
      claimed: false,
      heldBy: 'resolver 1, on another repository',
    });
    await expect(
      service.updateOwn({
        projectId: web,
        key: 'PAY-65',
        slot: 1,
        runId: await sessionOf(developer, web),
        owner: developer,
        patch: { status: 'needs_human' },
      }),
    ).rejects.toThrow('PAY-65 belongs to resolver 1, on another repository');
  });

  test('Given a planned ticket, when it is asked whether a resolver may be given it, then not while one holds it open, its own member told which resolver and a colleague that it is another member’s; once it is closed, or when none claimed it, yes', async () => {
    const ask = (owner: OwnerRef, projectId: string) =>
      service.implementationRefusal(owner, { projectId, key: 'PAY-66' });
    expect(await ask(developer, developerProject)).toBeNull();
    await claimBy(developer, developerProject, 'PAY-66');

    expect(await ask(developer, developerProject)).toMatchObject({
      code: 'TICKET_HELD_BY_ANOTHER',
      message: 'PAY-66 belongs to resolver 1',
    });
    expect(await ask(grace, graceProject)).toMatchObject({
      message: "PAY-66 belongs to another member's resolver 1",
    });
    for (const status of ['merged', 'declined', 'cancelled'] as const) {
      await db.prisma.ticket.updateMany({ where: { key: 'PAY-66' }, data: { status } });
      expect(await ask(developer, developerProject)).toBeNull();
    }
  });

  test('Given two members claiming one new ticket at once, when both inserts race, then exactly one holds it', async () => {
    const answers = await Promise.all([
      claimBy(developer, developerProject, 'PAY-64'),
      claimBy(grace, graceProject, 'PAY-64'),
    ]);

    expect(answers.filter((answer) => answer.claimed)).toHaveLength(1);
    expect(await rowsOf('PAY-64')).toHaveLength(1);
  });
});

// A claim by a session started for a ticket on an existing branch chosen at Start (D136).
const claimOn = async (owner: OwnerRef, projectId: string, key: string, branch: string) =>
  service.claim({
    projectId,
    key,
    slot: 1,
    runId: await sessionOf(owner, projectId),
    startedFor: {
      key,
      summary: 'Retry the checkout',
      type: 'story',
      branch,
      builderStartedAt: null,
    },
    tracker: null,
    owner,
  });

describe('One open ticket per branch in the organization (D136), on a migrated PostgreSQL database', () => {
  test('Given a session started on an existing branch, when it claims its ticket, then the ticket is on that branch, written by the claim', async () => {
    expect(await claimOn(developer, developerProject, 'PAY-70', 'PAY-70-spike')).toMatchObject({
      claimed: true,
      ticket: { key: 'PAY-70', branch: 'PAY-70-spike' },
    });
  });

  test('Given two tickets started on one branch, when both claims race, then exactly one holds it and the other is refused TICKET_BRANCH_HELD', async () => {
    const answers = await Promise.allSettled([
      claimOn(developer, developerProject, 'PAY-71', 'shared-spike'),
      claimOn(grace, graceProject, 'PAY-72', 'shared-spike'),
    ]);

    expect(answers.filter((answer) => answer.status === 'fulfilled')).toHaveLength(1);
    expect(answers.find((answer) => answer.status === 'rejected')).toMatchObject({
      reason: { code: 'TICKET_BRANCH_HELD' },
    });
    expect(await db.prisma.ticket.count({ where: { branch: 'shared-spike' } })).toBe(1);
  });

  test('Given a merged ticket whose branch another open ticket took since, when its resolver sets it open again, then it is refused TICKET_BRANCH_TAKEN and stays merged (D136)', async () => {
    await claimOn(developer, developerProject, 'PAY-80', 'reused-spike');
    await db.prisma.ticket.updateMany({ where: { key: 'PAY-80' }, data: { status: 'merged' } });
    await claimOn(developer, developerProject, 'PAY-81', 'reused-spike');

    await expect(
      service.updateOwn({
        projectId: developerProject,
        key: 'PAY-80',
        slot: 1,
        runId: await sessionOf(developer, developerProject),
        owner: developer,
        patch: { status: 'pr_open' },
      }),
    ).rejects.toMatchObject({ code: 'TICKET_BRANCH_TAKEN' });
    expect(
      await db.prisma.ticket.findFirstOrThrow({
        where: { key: 'PAY-80' },
        select: { status: true },
      }),
    ).toEqual({ status: 'merged' });
  });

  test('Given a merged ticket on its branch, when a session not started for it claims it again, then it keeps its branch: only its own session names one', async () => {
    await claimOn(developer, developerProject, 'PAY-82', 'kept-spike');
    await db.prisma.ticket.updateMany({ where: { key: 'PAY-82' }, data: { status: 'merged' } });

    expect(await claimBy(developer, developerProject, 'PAY-82')).toMatchObject({
      claimed: true,
      ticket: { key: 'PAY-82', branch: 'kept-spike' },
    });
  });

  test('Given a ticket its session already holds on its branch, when a session of it claims it again, then it is its own: claimed, never refused for its own branch', async () => {
    await claimOn(developer, developerProject, 'PAY-73', 'PAY-73-spike');

    expect(await claimOn(developer, developerProject, 'PAY-73', 'PAY-73-spike')).toMatchObject({
      claimed: true,
      ticket: { key: 'PAY-73', branch: 'PAY-73-spike' },
    });
  });
});
