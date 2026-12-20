import { createPerson, createOrganization } from './tenant-rows';
import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { CATALOGUE, INTEGRATIONS } from '../connectors/catalogue-fixtures';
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
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import {
  addMember,
  createProject,
  developer,
  migratedDatabase,
  type TestDatabase,
} from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The keys of a tenant on a migrated PostgreSQL database (D30): two organizations scanning one path
// each with their own project; each member's built-in connectors, a key taken refused only for its
// own member; each member's keys of one harness; one tracker key started in two organizations, each
// finding its own Builder ticket; a merged ticket claimed again by a teammate's session, theirs.
let db: TestDatabase;
let teammate: OwnerRef;
let stranger: OwnerRef;

const connectors = () =>
  new PrismaConnectorRepository(
    db.prisma,
    new ConnectorMapper(
      new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
      new ConnectorNamesUtils(
        new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
      ),
      new IntegrationsUtils(INTEGRATIONS),
    ),
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );

const credentials = () =>
  new PrismaCredentialRepository(
    db.prisma,
    new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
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

const tickets = () =>
  new PrismaTicketRepository(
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
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );

// A member of another organization, with its own admin.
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

const scanned = (path: string) => ({
  name: 'checkout',
  path,
  remoteUrl: 'git@bitbucket.org:acme/checkout.git',
  codeHost: 'bitbucket',
  codeHostRepo: 'acme/checkout',
  baseBranch: null,
});

beforeAll(async () => {
  db = await migratedDatabase();
  teammate = { ...developer, memberId: await addMember(db.prisma, 'grace') };
  stranger = await memberOfAnotherOrganization();
}, 60_000);

afterAll(() => db.close());

describe('The keys of a tenant, on a migrated PostgreSQL database (D30)', () => {
  test('Given two organizations scanning the same path, when both are stored, then each has its own project, and a second scan of one changes nothing of the other', async () => {
    const projects = new PrismaProjectRepository(
      db.prisma,
      new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
      new PrismaErrorsUtils(),
      new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    );

    await projects.saveScanned(scanned('/repos/shared'), developer);
    await projects.saveScanned(scanned('/repos/shared'), stranger);
    await projects.saveScanned(scanned('/repos/shared'), developer);

    expect(
      await db.prisma.project.findMany({
        where: { path: '/repos/shared' },
        select: { tenantId: true },
        orderBy: { tenantId: 'asc' },
      }),
    ).toEqual([{ tenantId: developer.tenantId }, { tenantId: 'organization-other' }]);
  });

  test('Given two members, when the built-in connectors are ensured for both, then each has their own, and a key taken is refused only for its own member', async () => {
    const repository = connectors();
    for (const owner of [developer, teammate]) {
      for (const { defaults } of CATALOGUE) {
        await repository.ensureDefault(defaults, owner);
      }
    }
    const sentry = {
      key: 'sentry',
      name: 'Sentry',
      description: '',
      url: 'https://mcp.sentry.dev/mcp',
      authScheme: 'bearer' as const,
    };

    const first = await repository.create(sentry, developer);
    const again = await repository.create(sentry, developer);
    const theirs = await repository.create(sentry, teammate);

    expect((await repository.list(developer)).map((connector) => connector.key).sort()).toEqual(
      [...CATALOGUE.map(({ defaults }) => defaults.key), 'sentry'].sort(),
    );
    expect((await repository.list(teammate)).length).toBe(CATALOGUE.length + 1);
    expect([first !== null, again, theirs !== null]).toEqual([true, null, true]);
    expect((await repository.findForUse(teammate, 'jira'))?.memberId).toBe(teammate.memberId);
  });

  test("Given two members' keys of one harness, when each is read, then each member reads their own", async () => {
    const harness = await db.prisma.harness.create({
      data: { key: 'claude-test', name: 'Claude', description: '' },
      select: { id: true },
    });
    const repository = credentials();
    const key = (secret: string) => ({
      label: 'key',
      username: null,
      secret,
      hint: '…',
      expiresAt: null,
    });

    await repository.saveForHarness(harness.id, key('v1:mine'), developer);
    await repository.saveForHarness(harness.id, key('v1:theirs'), teammate);
    await repository.saveForHarness(harness.id, key('v1:mine-again'), developer);

    expect((await repository.findStoredForHarness(harness.id, developer))?.encryptedSecret).toBe(
      'v1:mine-again',
    );
    expect((await repository.findStoredForHarness(harness.id, teammate))?.encryptedSecret).toBe(
      'v1:theirs',
    );
  });

  test('Given one tracker key started in two organizations, when each looks it up, then each finds its own Builder ticket', async () => {
    const repository = builderTickets();
    const projectId = (await createProject(db.prisma, 'builder-keys')).id;
    const otherProject = await db.prisma.project.create({
      data: {
        tenantId: stranger.tenantId,
        memberId: stranger.memberId,
        name: 'theirs',
        path: '/repos/theirs',
      },
      select: { id: true },
    });

    const mine = await repository.create({
      owner: developer,
      key: 'PAY-1',
      summary: 'a',
      projectId,
      origin: 'started',
      planTicketId: null,
    });
    const theirs = await repository.create({
      owner: stranger,
      key: 'PAY-1',
      summary: 'b',
      projectId: otherProject.id,
      origin: 'started',
      planTicketId: null,
    });
    const twice = await repository.create({
      owner: developer,
      key: 'PAY-1',
      summary: 'a',
      projectId,
      origin: 'started',
      planTicketId: null,
    });

    expect(twice).toBeNull();
    expect((await repository.findByKey(developer, 'PAY-1'))?.id).toBe(mine);
    expect((await repository.findByKey(stranger, 'PAY-1'))?.id).toBe(theirs);
    expect((await repository.refsOf(stranger, ['PAY-1'])).map((ref) => ref.id)).toEqual([theirs]);
  });

  test("Given a merged ticket of a member, when a teammate's session claims it again, then it is the teammate's", async () => {
    const repository = tickets();
    const projectId = (await createProject(db.prisma, 'reclaim')).id;
    const ticket = await repository.create({
      owner: developer,
      projectId,
      key: 'PAY-9',
      slot: 1,
      status: 'merged',
    });

    const reclaimed = await repository.reclaimClosed({
      projectId,
      key: 'PAY-9',
      slot: 2,
      summary: null,
      owner: teammate,
      builderStartedAt: null,
      branch: null,
    });

    expect(reclaimed).toBe(1);
    expect(
      await db.prisma.ticket.findUnique({
        where: { id: ticket?.id ?? '' },
        select: { ownerId: true, slot: true, status: true },
      }),
    ).toEqual({ ownerId: teammate.memberId, slot: 2, status: 'in_progress' });
  });
});
