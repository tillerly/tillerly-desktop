import { createPerson, createOrganization } from './tenant-rows';
import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import type { BuilderService } from '../../src/builder/builder.service';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { DeactivationMapper } from '../../src/deactivation/deactivation.mapper';
import { DeactivationService } from '../../src/deactivation/deactivation.service';
import { DeactivationRulesUtils } from '../../src/deactivation/utils/deactivation-rules.utils';
import type { CurrentMember } from '../../src/members/members.interface';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { PrismaTriageScheduleRepository } from '../../src/triage-schedules/prisma/prisma-triage-schedule.repository';
import type { TriageScheduleQueriesService } from '../../src/triage-schedules/triage-schedule-queries.service';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import { SlotNameUtils } from '../../src/runs/utils/slot-name.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { HumanActionMapper } from '../../src/work/human-actions/human-action.mapper';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { PrismaHumanActionRepository } from '../../src/work/human-actions/prisma/prisma-human-action.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import {
  addMember,
  createProject,
  currentMember,
  developer,
  migratedDatabase,
  pairedRunner,
  passwordLinksOver,
  seedDeveloper,
  signInsOver,
  tenancyOver,
  type TestDatabase,
  type TestTenancy,
} from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// A member's deactivation (D74, 7.4c) through the real repositories of every module it reads and
// writes, on a migrated PostgreSQL database, in the one transaction PrismaModule provides.

let db: TestDatabase;
let tenancy: TestTenancy;
let admin: CurrentMember;
let projectId: string;
let resolverId: string;
let grace: OwnerRef;

const transactionsOf = () => db.transactions;

const deactivationOver = (failingCredentials = false) => {
  const transactions = transactionsOf();
  const builderRows = new PrismaBuilderTicketRepository(
    db.prisma,
    new BuilderTicketMapper(
      new JsonUtils(),
      new BuilderTimelineUtils(),
      new TicketSessionsUtils(),
      new OwnerUtils(),
    ),
    new BuilderFlowUtils(new OptionalUtils()),
    new PrismaErrorsUtils(),
    transactions,
    db.writer,
    new PeriodSqlUtils(),
  );
  const runRows = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: transactions,
  });
  const ticketRows = new PrismaTicketRepository(
    db.prisma,
    new TicketMapper(
      new TicketSessionsUtils(),
      new BuildStateUtils(),
      new PlannedTicketUtils(new TicketBranchUtils()),
      new CodeHostsService([], new RepositoryUrlUtils()),
      new OwnerUtils(),
      new OptionalUtils(),
    ),
    new PaginationUtils(),
    new PrismaErrorsUtils(),
    db.writer,
    new TicketEventsUtils(),
    new TicketWaitingUtils(),
    transactions,
  );
  const actionRows = new PrismaHumanActionRepository(
    db.prisma,
    new HumanActionMapper(new CodeHostsService([], new RepositoryUrlUtils())),
    new PaginationUtils(),
    transactions,
    new PrismaErrorsUtils(),
    new OptionalUtils(),
    db.writer,
  );
  const scheduleRows = new PrismaTriageScheduleRepository(
    db.prisma,
    new TriageScheduleMapper(),
    transactions,
  );
  const credentialRows = new PrismaCredentialRepository(
    db.prisma,
    new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
    transactions,
  );
  return new DeactivationService(
    transactions,
    tenancy.members,
    { activeOf: builderRows.activeOf.bind(builderRows) } as unknown as BuilderService,
    { activeOf: runRows.planWork.activeOf.bind(runRows.planWork) } as unknown as RunQueriesService,
    { countOpen: ticketRows.countOpen.bind(ticketRows) } as unknown as TicketQueriesService,
    {
      countOpen: (owner: OwnerRef) => actionRows.countOpen(owner, {}),
    } as unknown as HumanActionsService,
    tenancy.teams,
    {
      turnOffTriagesOf: scheduleRows.turnOffTriagesOf.bind(scheduleRows),
    } as unknown as TriageScheduleQueriesService,
    {
      deleteAllOf: failingCredentials
        ? () => Promise.reject(new Error('the disk is full'))
        : credentialRows.deleteAllOf.bind(credentialRows),
    } as unknown as CredentialsService,
    signInsOver(db),
    passwordLinksOver(db, tenancy.members),
    new DeactivationRulesUtils(),
    new DeactivationMapper(new SlotNameUtils()),
  );
};

// Grace's live work, one of each kind, on the member's project: her Builder ticket is
// planned, so the plan it is of is being implemented.
const liveWork = async () => {
  const plan = await db.prisma.plan.create({
    data: { tenantId: grace.tenantId, ownerId: grace.memberId, title: 'Instalments' },
    select: { id: true },
  });
  const planTicket = await db.prisma.planTicket.create({
    data: {
      planId: plan.id,
      projectId,
      position: 1,
      type: 'task',
      title: 'Round the last instalment',
      impactedService: 'checkout',
      storyPoints: 1,
      description: 'Round it.',
    },
    select: { id: true },
  });
  const builder = await db.prisma.builderTicket.create({
    data: {
      tenantId: grace.tenantId,
      ownerId: grace.memberId,
      key: 'PAY-7',
      summary: 'Round the last instalment',
      projectId,
      status: 'active',
      planTicketId: planTicket.id,
    },
    select: { id: true },
  });
  const run = await db.prisma.run.create({
    data: { ...grace, actorId: resolverId, projectId, slot: 2, trigger: 'manual' },
    select: { id: true },
  });
  await db.prisma.ticket.create({
    data: {
      tenantId: grace.tenantId,
      ownerId: grace.memberId,
      projectId,
      key: 'PAY-7',
      slot: 2,
      status: 'pr_open',
    },
  });
  await db.prisma.humanAction.create({
    data: { ...grace, projectId, actorType: 'resolver', slot: 2, message: 'Open the PR' },
  });
  return { builderId: builder.id, planId: plan.id, runId: run.id };
};

// What a member leaves when deactivated: a team, a Runner, a triage schedule, a credential.
const belongings = async () => {
  await db.prisma.teamMember.create({
    data: { teamId: DEVELOPMENT_SEED.teamId, memberId: grace.memberId, role: 'member' },
  });
  await pairedRunner(db.prisma, grace);
  await db.prisma.triageSchedule.create({
    data: {
      projectId,
      memberId: grace.memberId,
      enabled: true,
      intervalHours: 4,
      nextRunAt: new Date(),
    },
  });
  // A credential is a connector's or a harness's (credentials_of_one_owner): one of her connectors.
  const connector = await db.prisma.connector.create({
    data: {
      ...grace,
      key: 'tracker',
      name: 'Tracker',
      description: '',
      kind: 'api',
      authMode: 'credential',
      authScheme: 'bearer',
    },
    select: { id: true },
  });
  await db.prisma.credential.create({
    data: { ...grace, connectorId: connector.id, label: 'token', secret: 'v1:x', hint: '…x' },
  });
};

beforeAll(async () => {
  db = await migratedDatabase();
  tenancy = tenancyOver(db.prisma, db.transactions);
  await seedDeveloper(db.prisma);
  admin = await currentMember(db.prisma, developer.memberId);
  projectId = (await createProject(db.prisma, 'deactivation')).id;
  resolverId = (
    await db.prisma.actor.create({
      data: { type: 'resolver', name: 'Resolver', description: '' },
      select: { id: true },
    })
  ).id;
}, 60_000);

beforeEach(async () => {
  grace = {
    tenantId: developer.tenantId,
    memberId: await addMember(db.prisma, `grace-${Date.now()}-${Math.random()}`),
  };
});

afterAll(() => db.close());

describe('Deactivating a member (D74, 7.4c), on a migrated PostgreSQL database', () => {
  test('Given a member with live work of every kind, when the dialog reads it, then each is there; and Deactivate is refused MEMBER_HAS_LIVE_WORK, nothing written', async () => {
    // given
    const { builderId, planId, runId } = await liveWork();
    await belongings();
    const deactivation = deactivationOver();

    // when
    const view = await deactivation.liveWork(admin, grace.memberId);

    // then
    expect(view.blocked).toBe(true);
    expect(view.liveWork).toEqual({
      builderTickets: [{ id: builderId, key: 'PAY-7', summary: 'Round the last instalment' }],
      plans: [{ id: planId, title: 'Instalments' }],
      sessions: [{ id: runId, name: 'Resolver 2', ticketKey: null }],
      openTickets: 1,
      openHumanActions: 1,
    });
    await expect(deactivation.deactivate(admin, grace.memberId)).rejects.toMatchObject({
      code: 'MEMBER_HAS_LIVE_WORK',
    });
    expect(
      await db.prisma.member.findUniqueOrThrow({
        where: { id: grace.memberId },
        select: { removedAt: true },
      }),
    ).toEqual({ removedAt: null });
    expect(await db.prisma.credential.count({ where: { memberId: grace.memberId } })).toBe(1);
  });

  test("Given a member with no live work, when an admin deactivates them, then they are deactivated — their person's Runner kept, serving their own tenant —, their triage off, out of their teams, their credentials deleted, their sign-ins ended and their password link deleted; their projects stay, they no longer sign in, and they are listed last", async () => {
    // given
    await belongings();
    const owned = await db.prisma.project.create({
      data: { ...grace, name: `graces-${grace.memberId}`, path: `/repos/${grace.memberId}` },
      select: { id: true },
    });
    const { userId } = await db.prisma.member.findUniqueOrThrow({
      where: { id: grace.memberId },
      select: { userId: true },
    });
    await db.prisma.signIn.create({
      data: {
        userId,
        tokenHash: `sign-in-of-${userId}`,
        lastUsedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    await db.prisma.passwordLink.create({
      data: { userId, tokenHash: `link-of-${userId}`, expiresAt: new Date(Date.now() + 60_000) },
    });

    // when
    await deactivationOver().deactivate(admin, grace.memberId);

    // then
    const member = await db.prisma.member.findUniqueOrThrow({
      where: { id: grace.memberId },
      select: { removedAt: true },
    });
    expect(member.removedAt).toBeInstanceOf(Date);
    expect(await db.prisma.runner.count({ where: { userId, revokedAt: null } })).toBe(1);
    expect(
      await db.prisma.triageSchedule.findFirstOrThrow({
        where: { memberId: grace.memberId },
        select: { enabled: true, nextRunAt: true },
      }),
    ).toEqual({ enabled: false, nextRunAt: null });
    // out of every team, their membership kept as the team's history (D151)
    expect(
      await db.prisma.teamMember.findMany({
        where: { memberId: grace.memberId },
        select: { leftAt: true },
      }),
    ).toEqual([{ leftAt: member.removedAt }]);
    expect(await db.prisma.credential.count({ where: { memberId: grace.memberId } })).toBe(0);
    expect(await db.prisma.project.count({ where: { id: owned.id } })).toBe(1);
    expect(await db.prisma.signIn.count({ where: { userId } })).toBe(0);
    expect(await db.prisma.passwordLink.count({ where: { userId } })).toBe(0);
    expect(await tenancy.members.currentOfUser(userId)).toBeNull();
    const listed = await tenancy.members.list(admin);
    expect(listed.at(-1)).toMatchObject({ id: grace.memberId, deactivated: true, teams: [] });
    await expect(deactivationOver().deactivate(admin, grace.memberId)).rejects.toMatchObject({
      code: 'MEMBER_ALREADY_DEACTIVATED',
    });
  });

  test('Given a write of the deactivation failing, when an admin deactivates a member, then nothing of it is left: the transaction rolls back', async () => {
    // given
    await belongings();

    // when
    await expect(deactivationOver(true).deactivate(admin, grace.memberId)).rejects.toThrow(
      'the disk is full',
    );

    // then
    expect(
      await db.prisma.member.findUniqueOrThrow({
        where: { id: grace.memberId },
        select: { removedAt: true },
      }),
    ).toEqual({ removedAt: null });
    const { userId } = await db.prisma.member.findUniqueOrThrow({
      where: { id: grace.memberId },
      select: { userId: true },
    });
    expect(await db.prisma.runner.count({ where: { userId, revokedAt: null } })).toBe(1);
    expect(
      await db.prisma.teamMember.count({ where: { memberId: grace.memberId, leftAt: null } }),
    ).toBe(1);
  });

  test("Given an admin, when they deactivate themselves, then it is refused DEACTIVATE_YOURSELF; another organization's member is not found", async () => {
    await expect(deactivationOver().deactivate(admin, admin.memberId)).rejects.toMatchObject({
      code: 'DEACTIVATE_YOURSELF',
    });
    await createOrganization(db.prisma, { id: 'organization-elsewhere', name: 'Elsewhere' });
    const stranger = await createPerson(db.prisma, {
      subject: 'dev:elsewhere',
      email: 'elsewhere@example.com',
      name: 'Elsewhere',
    });
    const theirs = await db.prisma.member.create({
      data: {
        tenantId: 'organization-elsewhere',
        tenantKind: 'organization',
        userId: stranger.id,
        role: 'admin',
      },
      select: { id: true },
    });
    await expect(deactivationOver().liveWork(admin, theirs.id)).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
    await expect(deactivationOver().deactivate(admin, theirs.id)).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
  });

  test("Given a member deactivated, when an invitation of their email is accepted, then the same row is a member again, with the invitation's role, and signs in", async () => {
    // given
    await deactivationOver().deactivate(admin, grace.memberId);
    const { userId } = await db.prisma.member.findUniqueOrThrow({
      where: { id: grace.memberId },
      select: { userId: true },
    });

    // when
    const id = await db.transactions.run(() =>
      tenancy.members.admit({ tenantId: grace.tenantId, userId, role: 'admin' }),
    );

    // then
    expect(id).toBe(grace.memberId);
    expect(await tenancy.members.currentOfUser(userId)).toMatchObject({
      memberId: grace.memberId,
      organizationRole: 'admin',
    });
  });
});
