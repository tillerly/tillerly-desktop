import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import type { BuilderService } from '../../src/builder/builder.service';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { DAY_MS } from '../../src/common/common.constants';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { MemberActivityMapper } from '../../src/member-activity/member-activity.mapper';
import { MemberActivityService } from '../../src/member-activity/member-activity.service';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ProjectQueriesService } from '../../src/projects/project-queries.service';
import type { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { runRepositoriesOver } from '../runs/run-repositories';
import {
  addMember,
  developer,
  migratedDatabase,
  pairedRunner,
  runnersOver,
  tenancyOver,
  type TestDatabase,
} from './database';

// What every member of the organization is doing (GET /api/members/activity), through the real
// repositories of the modules that own each fact, on a migrated PostgreSQL database.

let db: TestDatabase;
let presence: RunnerPresenceService;
let service: MemberActivityService;
let grace: OwnerRef;
let ada: OwnerRef;
let resolverId: string;

const projectMapper = () => new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper());

beforeAll(async () => {
  db = await migratedDatabase();
  const runners = runnersOver(db);
  presence = runners.presence;
  const runRows = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: projectMapper(),
    transactions: db.transactions,
  });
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
    db.transactions,
    db.writer,
    new PeriodSqlUtils(),
  );
  service = new MemberActivityService(
    tenancyOver(db.prisma).members,
    runners.runners,
    new ProjectQueriesService(
      new PrismaProjectRepository(
        db.prisma,
        projectMapper(),
        new PrismaErrorsUtils(),
        db.transactions,
      ),
    ),
    {
      countActiveOfMembers: builderRows.countActiveOfMembers.bind(builderRows),
    } as unknown as BuilderService,
    {
      costSinceOfMembers: runRows.views.costSinceOfMembers.bind(runRows.views),
    } as unknown as RunQueriesService,
    new MemberActivityMapper(),
  );
  grace = {
    tenantId: developer.tenantId,
    memberId: await addMember(db.prisma, 'grace'),
  };
  ada = { tenantId: developer.tenantId, memberId: await addMember(db.prisma, 'ada') };
  ({ id: resolverId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(async () => {
  presence.onModuleDestroy();
  await db.close();
});

// A project of the member, enabled or not; on no code host, the dashboard does not show it.
const project = (owner: OwnerRef, name: string, enabled: boolean, codeHostRepo: string | null) =>
  db.prisma.project.create({
    data: {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      name,
      enabled,
      codeHost: codeHostRepo && 'bitbucket',
      codeHostRepo,
    },
    select: { id: true },
  });

const builderTicket = (owner: OwnerRef, projectId: string, key: string, done: boolean) =>
  db.prisma.builderTicket.create({
    data: {
      tenantId: owner.tenantId,
      ownerId: owner.memberId,
      key,
      summary: key,
      projectId,
      status: done ? 'done' : 'active',
    },
  });

// A session of the member's that finished at a moment, having cost what it cost; or one still queued.
const finishedRun = (owner: OwnerRef, finishedAt: Date | null, costUsd: number | null) =>
  db.prisma.run.create({
    data: {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      actorId: resolverId,
      slot: 1,
      trigger: 'manual',
      status: finishedAt ? 'succeeded' : 'queued',
      finishedAt,
      costUsd,
    },
  });

describe('MemberActivityService.list: what each member of the organization is doing, on a migrated PostgreSQL database', () => {
  test('Given a member with a Runner connected, projects, Builder tickets and sessions, one whose Runner is offline and one with nothing, when the activity is read, then each has their own figures, and nothing is a zero', async () => {
    // given: the seed member's Runner connected, two projects enabled of three shown, one not shown
    const now = new Date();
    presence.arrived(await pairedRunner(db.prisma, developer));
    const checkout = await project(developer, 'checkout', true, 'acme/checkout');
    await project(developer, 'ledger', true, 'acme/ledger');
    await project(developer, 'notes', false, 'acme/notes');
    await project(developer, 'scratch', true, null);
    await builderTicket(developer, checkout.id, 'PAY-1', false);
    await builderTicket(developer, checkout.id, 'PAY-2', false);
    await builderTicket(developer, checkout.id, 'PAY-3', true);
    await finishedRun(developer, new Date(now.getTime() - 2 * DAY_MS), 1.5);
    await finishedRun(developer, new Date(now.getTime() - 3 * DAY_MS), 2);
    await finishedRun(developer, new Date(now.getTime() - 3 * DAY_MS), null);
    await finishedRun(developer, new Date(now.getTime() - 10 * DAY_MS), 4);
    await finishedRun(developer, null, null);
    // and Grace's Runner paired, last seen an hour ago, not connected
    const graceSeen = new Date(now.getTime() - DAY_MS / 24);
    await pairedRunner(db.prisma, grace, graceSeen);

    // when
    const activity = await service.list(developer, now);

    // then: Ada has no Runner and nothing; a session older than 7 days, or with no cost, adds nothing
    expect(activity).toHaveLength(3);
    expect(activity).toEqual(
      expect.arrayContaining([
        {
          memberId: developer.memberId,
          runner: {
            name: `machine-of-${developer.memberId}`,
            online: true,
            lastSeenAt: expect.any(String),
          },
          enabledProjects: 2,
          activeBuilderTickets: 2,
          costLast7DaysUsd: 3.5,
        },
        {
          memberId: grace.memberId,
          runner: {
            name: `machine-of-${grace.memberId}`,
            online: false,
            lastSeenAt: graceSeen.toISOString(),
          },
          enabledProjects: 0,
          activeBuilderTickets: 0,
          costLast7DaysUsd: 0,
        },
        {
          memberId: ada.memberId,
          runner: null,
          enabledProjects: 0,
          activeBuilderTickets: 0,
          costLast7DaysUsd: 0,
        },
      ]),
    );
  });
});
