import { createPerson, createOrganization } from './tenant-rows';
import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { PrismaTriageScheduleRepository } from '../../src/triage-schedules/prisma/prisma-triage-schedule.repository';
import { planningOver } from './planning-over';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { BuildMapper } from '../../src/work/builds/build.mapper';
import { PrismaBuildRepository } from '../../src/work/builds/prisma/prisma-build.repository';
import { PrismaPlanDraftRepository } from '../../src/plans/drafts/prisma/prisma-plan-draft.repository';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { OPEN_THE_PR } from '../../src/work/human-actions/human-actions.constants';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import {
  addMember,
  createProject,
  developer,
  developerOwns,
  migratedDatabase,
  type TestDatabase,
} from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The reads of a tenant on a migrated PostgreSQL database (D40): another tenant's rows read,
// listed, changed or deleted by id not found — projects, connectors and credentials, plans, Builder
// tickets, runs and their logs, tickets and human actions —; the services the workflow MCP tools
// call read in their run owner's organization; the loops asking one organization at a time, and the
// indexes they read with no whole-table scan; the order of the done items and the text a rule
// matches, on PostgreSQL as on SQLite before.
let db: TestDatabase;
// A member of another organization, and a teammate in the seed member's.
let stranger: OwnerRef;
let teammate: OwnerRef;
let projectId: string;

const resolverActor = () =>
  db.prisma.actor.upsert({
    where: { type: 'resolver' },
    create: { type: 'resolver', name: 'Resolver', description: '' },
    update: {},
    select: { id: true },
  });

const projects = () =>
  new PrismaProjectRepository(
    db.prisma,
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );

const credentialMapper = () =>
  new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils()));

const connectors = () =>
  new PrismaConnectorRepository(
    db.prisma,
    new ConnectorMapper(
      credentialMapper(),
      new ConnectorNamesUtils(
        new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
      ),
      new IntegrationsUtils(INTEGRATIONS),
    ),
    new PrismaErrorsUtils(),
  );

const plans = () => planningOver(db).plans;

const planning = () => planningOver(db);

const triageSchedules = () =>
  new PrismaTriageScheduleRepository(
    db.prisma,
    new TriageScheduleMapper(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );

const builderTickets = () =>
  new PrismaBuilderTicketRepository(
    db.prisma,
    new BuilderTicketMapper(
      new JsonUtils(),
      new BuilderTimelineUtils(),
      new TicketSessionsUtils(),
      new OwnerUtils(),
    ),
    new BuilderFlowUtils(new OptionalUtils()),
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    db.writer,
    new PeriodSqlUtils(),
  );

const runs = () =>
  runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: new PrismaTransactions(
      db.prisma,
      new PrismaErrorsUtils(),
      new TransactionPauseUtils(),
    ),
  });

const ticketMapper = () =>
  new TicketMapper(
    new TicketSessionsUtils(),
    new BuildStateUtils(),
    new PlannedTicketUtils(new TicketBranchUtils()),
    new CodeHostsService([], new RepositoryUrlUtils()),
    new OwnerUtils(),
    new OptionalUtils(),
  );

const followedTickets = () =>
  new PrismaFollowedTicketRepository(
    db.prisma,
    ticketMapper(),
    db.writer,
    new TicketWaitingUtils(),
  );

const tickets = () =>
  new PrismaTicketRepository(
    db.prisma,
    ticketMapper(),
    new PaginationUtils(),
    new PrismaErrorsUtils(),
    db.writer,
    new TicketEventsUtils(),
    new TicketWaitingUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );

const humanActions = () =>
  new PrismaHumanActionRepository(
    db.prisma,
    new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
    new PaginationUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    new PrismaErrorsUtils(),
    new OptionalUtils(),
    db.writer,
  );

const memberOfAnotherOrganization = async (): Promise<OwnerRef> => {
  await createOrganization(db.prisma, { id: 'organization-other', name: 'Other' });
  const user = await createPerson(db.prisma, {
    subject: 'dev:other',
    email: 'other@example.com',
    name: 'Other',
  });
  const member = await db.prisma.member.create({
    data: {
      tenantId: 'organization-other',
      tenantKind: 'organization',
      userId: user.id,
      role: 'admin',
    },
    select: { id: true },
  });
  return { tenantId: 'organization-other', memberId: member.id };
};

beforeAll(async () => {
  db = await migratedDatabase();
  stranger = await memberOfAnotherOrganization();
  teammate = { ...developer, memberId: await addMember(db.prisma, 'grace') };
  projectId = (await createProject(db.prisma, 'checkout')).id;
}, 60_000);

afterAll(() => db.close());

describe("Another tenant's rows read by their id are not found, on a migrated PostgreSQL database (D40)", () => {
  test("Given the seed member's project, when another organization reads, lists or changes it, then it is not found, and the seed member's own reads still find it", async () => {
    const repository = projects();

    expect(await repository.findRecord(stranger, projectId)).toBeNull();
    expect(await repository.findListing(stranger, projectId)).toBeNull();
    expect(await repository.listings(stranger)).toEqual([]);
    expect(await repository.countExisting(stranger, [projectId])).toBe(0);
    await repository.markMissing(stranger, [projectId]);

    expect((await repository.findRecord(developer, projectId))?.present).toBe(true);
    expect((await repository.listings(developer)).map((project) => project.id)).toEqual([
      projectId,
    ]);
  });

  test("Given the seed member's connector and its credential, when a teammate reads, changes or deletes them by id, then nothing is found, and the seed member's own still are", async () => {
    const repository = connectors();
    const id = (await repository.create(
      {
        key: 'sentry',
        name: 'Sentry',
        description: '',
        url: 'https://mcp.sentry.dev/mcp',
        authScheme: 'bearer',
      },
      developer,
    )) as string;
    await new PrismaCredentialRepository(
      db.prisma,
      credentialMapper(),
      new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    ).saveForConnector(
      id,
      { label: 'token', username: null, secret: 'v1:x', hint: '…x', expiresAt: null },
      developer,
    );
    const credentialId = (await repository.findById(developer, id))?.credential?.id ?? '';
    const credentials = new PrismaCredentialRepository(
      db.prisma,
      credentialMapper(),
      new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    );

    expect(await repository.findById(teammate, id)).toBeNull();
    expect(await repository.findForUseById(teammate, id)).toBeNull();
    expect(await repository.findByIds(teammate, [id])).toEqual([]);
    await expect(repository.update(teammate, id, { name: 'Taken' })).rejects.toThrow();
    await expect(repository.delete(teammate, id)).rejects.toThrow();
    expect(await credentials.update(teammate, credentialId, { label: 'taken' })).toBe(0);
    expect(await credentials.delete(teammate, credentialId)).toBe(0);

    expect((await repository.findById(developer, id))?.name).toBe('Sentry');
    expect((await repository.findById(developer, id))?.credential?.label).toBe('token');
  });

  test("Given the seed member's plan with a published ticket, when another organization reads, lists, changes or deletes it, then it is not found", async () => {
    const repository = plans();
    const { id: planId } = await db.prisma.plan.create({
      data: { ...developerOwns, title: 'Retries' },
      select: { id: true },
    });
    await db.prisma.planTicket.create({
      data: {
        planId,
        projectId,
        position: 1,
        type: 'story',
        title: 'Retry',
        impactedService: 'checkout',
        storyPoints: 1,
        description: '',
        ticketKey: 'PAY-7',
      },
    });

    expect(await repository.findById(stranger, planId)).toBeNull();
    expect(await repository.page(stranger, {})).toEqual({ rows: [], next: null });
    expect(await planning().implementation.plannedTickets(stranger, ['PAY-7'])).toEqual([]);
    expect(await repository.change(stranger, planId, { title: 'Taken' })).toBe(0);
    // A delete of another organization's plan matches nothing (a plan already gone is no refusal).
    await repository.delete(stranger, planId);

    expect((await repository.findById(developer, planId))?.title).toBe('Retries');
    expect(
      (await planning().implementation.plannedTickets(developer, ['PAY-7'])).map(
        (ref) => ref.planId,
      ),
    ).toEqual([planId]);
  });

  test("Given the seed member's Builder ticket, when another organization reads, lists or deletes it, then it is not found", async () => {
    const repository = builderTickets();
    const id = (await repository.create({
      owner: developer,
      key: 'PAY-8',
      summary: 'Retry',
      projectId,
      origin: 'started',
      planTicketId: null,
    })) as string;

    expect(await repository.findById(stranger, id)).toBeNull();
    expect(await repository.list(stranger, undefined)).toEqual([]);
    expect(await repository.delete(stranger, id)).toBe(0);

    expect((await repository.findById(developer, id))?.key).toBe('PAY-8');
  });

  test("Given the seed member's queued run with a log, when another organization reads, pages, cancels it or reads its log, then nothing is found, and it is still queued", async () => {
    const repository = runs();
    const actor = await resolverActor();
    const { id } = await repository.lifecycle.create({
      owner: developer,
      actorId: actor.id,
      slot: 1,
      projectId,
      trigger: 'manual',
    });
    await db.prisma.runLog.create({ data: { runId: id, seq: 1, kind: 'text', message: 'hello' } });

    expect(await repository.views.findDetail(stranger, id, null)).toBeNull();
    expect(await repository.queue.findStatus(stranger, id)).toBeNull();
    expect(await repository.views.logs(stranger, { runId: id, afterSeq: 0, limit: 10 })).toEqual(
      [],
    );
    expect((await repository.views.page(stranger, {})).rows).toEqual([]);
    await repository.lifecycle.cancel(stranger, id, 'taken', new Date());

    expect(await repository.queue.findStatus(developer, id)).toMatchObject({ status: 'queued' });
    expect(
      (await repository.views.logs(developer, { runId: id, afterSeq: 0, limit: 10 })).map(
        (line) => line.message,
      ),
    ).toEqual(['hello']);
  });

  test("Given the seed member's ticket and their human action, when another organization reads, changes or deletes them by id, then nothing is found or changed", async () => {
    const ticketRepository = tickets();
    const actionRepository = humanActions();
    const ticket = await db.prisma.ticket.create({
      data: { ...developerOwns, projectId, key: 'PAY-9', slot: 1, status: 'in_progress' },
      select: { id: true },
    });
    const { action } = await actionRepository.add({
      owner: developer,
      projectId,
      actorType: null,
      slot: null,
      ticketKey: 'PAY-9',
      message: 'groom it',
    });

    expect(await ticketRepository.findListing(stranger, ticket.id)).toBeNull();
    expect(await ticketRepository.findSessions(stranger, ticket.id)).toBeNull();
    expect(await ticketRepository.sessionsByKeys(stranger, ['PAY-9'])).toEqual([]);
    expect(await ticketRepository.change(stranger, ticket.id, { status: 'merged' })).toBe(0);
    expect(await ticketRepository.delete(stranger, ticket.id)).toBe(0);
    expect(await actionRepository.setDone(stranger, action.id, true, new Date())).toBe(0);
    expect(await actionRepository.findView(stranger, action.id)).toBeNull();
    expect(await actionRepository.countOpen(stranger, {})).toBe(0);
    expect(await actionRepository.listOpen(stranger, { done: false })).toEqual([]);

    expect((await ticketRepository.findListing(developer, ticket.id))?.status).toBe('in_progress');
    expect((await actionRepository.findView(developer, action.id))?.done).toBe(false);
  });
});

describe("The workflow MCP tools read in their run owner's organization (D40)", () => {
  test("Given the seed member's ticket, human action and published plan, when a run of another organization claims, changes, lists or records on them, then nothing is found or changed", async () => {
    const ticketRepository = tickets();
    const ref = { projectId, key: 'PAY-11' };
    await db.prisma.ticket.create({
      data: { ...developerOwns, ...ref, slot: 1, status: 'pr_open', pullRequestId: 11 },
    });
    await humanActions().add({
      owner: developer,
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'PAY-11',
      message: 'review it',
    });
    const { id: planId } = await db.prisma.plan.create({
      data: { ...developerOwns, title: 'Fees' },
      select: { id: true },
    });
    const { id: draftId } = await db.prisma.planTicket.create({
      data: {
        planId,
        projectId,
        position: 1,
        type: 'task',
        title: 'Fee',
        impactedService: 'checkout',
        storyPoints: 1,
        description: '',
      },
      select: { id: true },
    });
    const drafts = new PrismaPlanDraftRepository(
      db.prisma,
      new PrismaErrorsUtils(),
      new OptionalUtils(),
      db.transactions,
    );
    const theirPlan = { tenantId: stranger.tenantId, planId };

    expect(await ticketRepository.findByKey(stranger, ref)).toBeNull();
    expect(await ticketRepository.findFollowed(stranger, ref)).toBeNull();
    expect(await ticketRepository.changeOwn(stranger, { ...ref, slot: 1 }, { notes: 'x' })).toBe(0);
    expect(
      await followedTickets().openWithBranches(stranger, {
        codeHost: 'bitbucket',
        repo: 'acme/checkout',
      }),
    ).toEqual([]);
    expect((await ticketRepository.forResolver(stranger, projectId, 1, new Date(0))).open).toEqual(
      [],
    );
    // a colleague's resolver 1 is not theirs (D58): it reads none of the seed member's tickets
    expect((await ticketRepository.forResolver(teammate, projectId, 1, new Date(0))).open).toEqual(
      [],
    );
    expect(
      (await ticketRepository.forResolver(developer, projectId, 1, new Date(0))).open.map(
        (ticket) => ticket.key,
      ),
    ).toContain('PAY-11');
    expect(
      await humanActions().findOpen(stranger, {
        projectId,
        ticketKey: 'PAY-11',
        message: 'review it',
      }),
    ).toBeNull();
    expect(await drafts.recordTicketPublished(theirPlan, draftId, 'PAY-12', new Date())).toBe(0);
    await expect(planning().publishing.recordEpic(theirPlan, 'PAY-13')).rejects.toThrow();

    expect((await ticketRepository.findByKey(developer, ref))?.pullRequestId).toBe(11);
    expect(
      await drafts.recordTicketPublished(
        { tenantId: developer.tenantId, planId },
        draftId,
        'PAY-12',
        new Date(),
      ),
    ).toBe(1);
  });
});

describe('The background loops read one organization at a time (D40)', () => {
  test("Given the seed member's due triage, followed tickets and requested plan, when the loops ask which organizations have work, then only the seed member's is named, and reading another organization finds none", async () => {
    const { id: loops } = await db.prisma.project.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        name: 'loops',
        path: '/repos/loops',
        remoteUrl: 'git@bitbucket.org:acme/loops.git',
        codeHost: 'bitbucket',
        codeHostRepo: 'acme/loops',
        enabled: true,
      },
      select: { id: true },
    });
    const actor = await resolverActor();
    await db.prisma.projectConfiguration.create({
      data: { projectId: loops, actorId: actor.id, followComments: true },
    });
    await db.prisma.ticket.create({
      data: {
        ...developerOwns,
        projectId: loops,
        key: 'PAY-21',
        slot: 1,
        status: 'pr_open',
        pullRequestId: 21,
        headCommit: 'abc',
      },
    });
    await db.prisma.ticket.create({
      data: { ...developerOwns, projectId: loops, key: 'PAY-22', slot: 1, status: 'needs_human' },
    });
    await db.prisma.triageSchedule.create({
      data: { projectId: loops, memberId: developer.memberId, enabled: true, intervalHours: 6 },
    });
    await db.prisma.plan.create({
      data: { ...developerOwns, title: 'Implemented', implementationRequestedAt: new Date() },
    });
    const followedRepository = followedTickets();
    const builds = new PrismaBuildRepository(
      db.prisma,
      new BuildMapper(new OwnerUtils()),
      new BuildStateUtils(),
      db.writer,
    );
    const now = new Date();

    const theirs = await Promise.all([
      triageSchedules().due(stranger, now),
      followedRepository.toSync(stranger),
      followedRepository.toReview(stranger),
      followedRepository.waitingForAnswers(stranger),
      builds.followed(stranger),
      planning().implementation.implementationRequested(stranger),
    ]);
    const mine = await Promise.all([
      triageSchedules().due(developer, now),
      followedRepository.toSync(developer),
      followedRepository.toReview(developer),
      followedRepository.waitingForAnswers(developer),
      builds.followed(developer),
      planning().implementation.implementationRequested(developer),
    ]);

    expect(theirs.map((rows) => rows.length)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(mine.map((rows) => rows.length > 0)).toEqual([true, true, true, true, true, true]);
    for (const name of ['empty-1', 'empty-2', 'empty-3']) {
      await createOrganization(db.prisma, { id: name, name });
    }
    const withWork = await Promise.all([
      triageSchedules().tenantsWithDue(now),
      followedRepository.tenantsToSync(),
      followedRepository.tenantsToReview(),
      followedRepository.tenantsWaitingForAnswers(),
      builds.tenantsFollowed(),
      planning().implementation.tenantsImplementing(),
    ]);
    // Only the seed member's organization has work: the stranger's and the empty ones are not read.
    expect(withWork).toEqual(Array(6).fill([{ tenantId: developer.tenantId }]));
  });

  test("Given two due triages of one organization, one on a project on no code host, when the organization's due triages are read, then only the shown project's is: the organization narrows the terms, never replaces them", async () => {
    const projectOf = async (name: string, codeHostRepo: string | null) =>
      (
        await db.prisma.project.create({
          data: {
            tenantId: developer.tenantId,
            memberId: developer.memberId,
            name,
            path: `/repos/${name}`,
            remoteUrl: null,
            codeHost: codeHostRepo === null ? null : 'bitbucket',
            codeHostRepo,
            enabled: true,
          },
          select: { id: true },
        })
      ).id;
    const shown = await projectOf('due-shown', 'acme/due-shown');
    const hidden = await projectOf('due-hidden', null);
    for (const projectId of [shown, hidden]) {
      await db.prisma.triageSchedule.create({
        data: { projectId, memberId: developer.memberId, enabled: true, intervalHours: 6 },
      });
    }

    const due = await triageSchedules().due(developer, new Date());

    const projectIds = due.map((triage) => triage.projectId);
    expect(projectIds).toContain(shown);
    expect(projectIds).not.toContain(hidden);
  });

  test('Given the indexes the loops read, when PostgreSQL plans the questions the loops ask with no whole-table scan allowed, then each reads its index', async () => {
    // On a table this small a scan is cheaper: turned off, the plan says which index serves.
    const planOf = (sql: string) =>
      db.prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe('SET LOCAL enable_seqscan = off');
        const rows = await tx.$queryRawUnsafe<{ 'QUERY PLAN': string }[]>(`EXPLAIN ${sql}`);
        return rows.map((row) => row['QUERY PLAN']).join(' | ');
      });

    expect(
      await planOf(
        `SELECT tenant_id FROM tickets WHERE status IN ('pushed', 'pr_open') GROUP BY tenant_id`,
      ),
    ).toContain('tickets_status_tenant_id_idx');
    // Any index led by the organization serves this one: its status, or its keys.
    const ofOrganization = await planOf(
      `SELECT id FROM tickets WHERE tenant_id = 'o' AND status = 'needs_human'`,
    );
    expect(ofOrganization).toMatch(/Scan using tickets_\w*tenant_id\w*/);
    expect(ofOrganization).not.toContain('Seq Scan');
    expect(
      await planOf(
        `SELECT tenant_id FROM plans WHERE implementation_requested_at IS NOT NULL GROUP BY tenant_id`,
      ),
    ).toContain('plans_implementation_requested');
  });
});

describe('The order of what was done, on PostgreSQL', () => {
  test('Given done items, one of them with no time it was done, when the done page is read, then the last done come first and the one with no time last, as SQLite ordered them', async () => {
    const { id: projectId } = await createProject(db.prisma, 'done-order');
    const item = (message: string, doneAt: Date | null) =>
      db.prisma.humanAction.create({
        data: { ...developer, projectId, message, done: true, doneAt },
      });
    await item('no time', null);
    await item('earlier', new Date('2026-10-01T10:00:00Z'));
    await item('later', new Date('2026-10-02T10:00:00Z'));

    const { rows } = await humanActions().pageDone(developer, { done: true, projectId });

    expect(rows.map((row) => row.message)).toEqual(['later', 'earlier', 'no time']);
  });
});

describe('The text a rule matches, on PostgreSQL', () => {
  test('Given an open item asking to open the PR, written with a capital by the agent, when the pull request is opened, then it is done, as SQLite matched it', async () => {
    const { id: projectId } = await createProject(db.prisma, 'open-the-pr');
    const { id } = await db.prisma.humanAction.create({
      data: {
        ...developer,
        projectId,
        ticketKey: 'K-1',
        message: 'Open the PR from fix/K-1 to main: https://example.com/new',
      },
    });

    await humanActions().closeOpenPullRequest(
      developer,
      { projectId, key: 'K-1' },
      new Date(),
      OPEN_THE_PR,
    );

    expect(await db.prisma.humanAction.findUnique({ where: { id } })).toMatchObject({ done: true });
  });
});
