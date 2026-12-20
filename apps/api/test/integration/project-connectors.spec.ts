import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { DEFAULT_TRIAGE_WINDOW_HOURS } from '../../src/triage-schedules/triage-schedules.constants';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { TriageNeedsLogs } from '../../src/projects/projects.errors';
import type { ConnectionWrite } from '../../src/projects/projects.interface';
import type { ScheduleChange } from '../../src/triage-schedules/triage-schedules.interface';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { PrismaTriageScheduleRepository } from '../../src/triage-schedules/prisma/prisma-triage-schedule.repository';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import {
  addMember,
  createProject,
  migratedDatabase,
  seedDeveloper,
  type TestDatabase,
  developer,
} from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import type { ProjectChange } from '../../src/projects/projects-internal.interface';

// A project's connectors by role, written by `PrismaProjectRepository.change` on a migrated
// PostgreSQL database: the three roles stored and read back, a role removed and one left out; a
// triage turned on without logs refused with nothing of the change written, logs removed under any
// member's triage on refused, and two such changes at once never leaving a triage on without logs;
// a connector in use kept by its foreign key; the `CHECK`s of `project_connectors` (a project key
// on Tickets alone, the two pages on Documentation alone); a window stored that is not offered read
// as the default.
//
// Also: another member reads and changes nothing of a member's project, not found, its member's
// schedule kept (D48); a member's window of 48 hours stored with the triage off and read back for
// them, a teammate with no schedule; the two changes at once seen failing with the count inside the
// transaction removed, and a page on a Tickets or a Logs row seen written without its `CHECK`.
let db: TestDatabase;
let projects: PrismaProjectRepository;
let schedules: PrismaTriageScheduleRepository;
let connectors: PrismaConnectorRepository;
let projectId: string;
let ids: Record<'jira' | 'atlassian' | 'datadog', string>;
let developerId: string;
let teammate: string;

beforeAll(async () => {
  db = await migratedDatabase();
  projects = new PrismaProjectRepository(
    db.prisma,
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
  schedules = new PrismaTriageScheduleRepository(
    db.prisma,
    new TriageScheduleMapper(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
  connectors = new PrismaConnectorRepository(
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
  const connector = (key: string, tracker: string | null = null) =>
    db.prisma.connector.create({
      data: {
        ...developer,
        key,
        name: key,
        description: '',
        kind: tracker ? 'api' : 'mcp',
        authMode: 'credential',
        authScheme: 'basic',
        tracker,
        builtIn: true,
      },
      select: { id: true },
    });
  ids = {
    jira: (await connector('jira', 'jira')).id,
    atlassian: (await connector('atlassian')).id,
    datadog: (await connector('datadog')).id,
  };
  const resolver = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  });
  projectId = (await createProject(db.prisma)).id;
  await db.prisma.projectConfiguration.create({
    data: { projectId, actorId: resolver.id },
  });
  developerId = await seedDeveloper(db.prisma);
  teammate = await addMember(db.prisma, 'grace');
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.prisma.projectConnector.deleteMany({});
  await db.prisma.triageSchedule.deleteMany({});
});

const TRIAGE_ON: ScheduleChange = {
  enabled: true,
  intervalHours: 6,
  maxWindowHours: 24,
  nextRunAt: null,
};
const TRIAGE_OFF: ScheduleChange = {
  enabled: false,
  intervalHours: 6,
  maxWindowHours: 24,
  nextRunAt: null,
};

const change = (connections: ConnectionWrite[], extra: Partial<ProjectChange> = {}) =>
  projects.change(developer, projectId, {
    connections,
    memberId: developerId,
    triageWithoutLogs: new TriageNeedsLogs('checkout'),
    ...extra,
  });

// What a write stores in the fields of the other roles: nothing.
const NO_FIELDS = { projectKey: null, label: null, adrLocation: null, domainLocation: null };

const tickets = (projectKey = 'PAYX', label: string | null = 'checkout'): ConnectionWrite => ({
  ...NO_FIELDS,
  role: 'tickets',
  connectorId: ids.jira,
  projectKey,
  label,
});

const role = (name: 'documentation' | 'logs', connectorId: string | null): ConnectionWrite => ({
  ...NO_FIELDS,
  role: name,
  connectorId,
});

const ADRS = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/43/Decisions';
const DOMAIN = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/44/Domain+model';

describe('The connectors of a project by role, on a migrated PostgreSQL database', () => {
  test('Given connectors for the three roles, when the project is changed, then its record has each one, the Tickets with its filter', async () => {
    await change([tickets(), role('documentation', ids.atlassian), role('logs', ids.datadog)]);

    const record = await projects.findRecord(developer, projectId);
    expect(record?.connectors).toEqual({
      tickets: expect.objectContaining({
        connectorKey: 'jira',
        tracker: 'jira',
        projectKey: 'PAYX',
        label: 'checkout',
      }),
      documentation: expect.objectContaining({ connectorKey: 'atlassian', role: 'documentation' }),
      logs: expect.objectContaining({ connectorKey: 'datadog', role: 'logs' }),
    });
  });

  test('Given a role set to none and one left out, when the project is changed, then the first goes and the other stays', async () => {
    await change([tickets(), role('documentation', ids.atlassian)]);

    await change([role('documentation', null)]);

    const record = await projects.findRecord(developer, projectId);
    expect(record?.connectors.documentation).toBeNull();
    expect(record?.connectors.tickets?.projectKey).toBe('PAYX');
  });

  test('Given no logs, when the triage is turned on, then it is refused and nothing of the change is written', async () => {
    await expect(change([tickets('NEW')], { triage: TRIAGE_ON })).rejects.toThrow(TriageNeedsLogs);

    expect((await projects.findRecord(developer, projectId))?.connectors.tickets).toBeNull();
    expect(await db.prisma.triageSchedule.count({ where: { projectId, enabled: true } })).toBe(0);
  });

  test('Given a window stored that is not among the windows offered, when the schedule is read, then it reads as the default', async () => {
    await change([], { triage: TRIAGE_OFF });
    await db.prisma.triageSchedule.updateMany({
      where: { projectId },
      data: { maxWindowHours: 6 },
    });

    expect((await schedules.find(developer, projectId))?.maxWindowHours).toBe(
      DEFAULT_TRIAGE_WINDOW_HOURS,
    );
  });

  test("Given the member's triage off, when its window is set to 48 hours, then it is stored and read back for them; a teammate has no schedule, whose window is the default", async () => {
    expect((await schedules.find(developer, projectId))?.maxWindowHours).toBeUndefined();

    await change([], { triage: { ...TRIAGE_OFF, maxWindowHours: 48 } });

    expect(await schedules.find(developer, projectId)).toMatchObject({
      enabled: false,
      maxWindowHours: 48,
    });
    expect(
      await schedules.find(
        { tenantId: developer.tenantId, memberId: 'member-teammate' },
        projectId,
      ),
    ).toBeNull();
  });

  test('Given the triage on, when its logs are removed, then it is refused; with the triage turned off in the same change, it is not', async () => {
    await change([role('logs', ids.datadog)], { triage: TRIAGE_ON });

    await expect(change([role('logs', null)])).rejects.toThrow(TriageNeedsLogs);
    await change([role('logs', null)], { triage: TRIAGE_OFF });

    expect((await projects.findRecord(developer, projectId))?.connectors.logs).toBeNull();
  });

  test('Given a teammate’s triage on, when the member removes the logs, then it is refused: no member’s triage is left without logs (D39)', async () => {
    await change([role('logs', ids.datadog)], { triage: TRIAGE_ON, memberId: teammate });

    await expect(change([role('logs', null)], { triage: TRIAGE_OFF })).rejects.toThrow(
      TriageNeedsLogs,
    );

    expect((await projects.findRecord(developer, projectId))?.connectors.logs).not.toBeNull();
  });

  test("Given another member of the organization, when they read or change the member's project, then it is not theirs: not found, and the member's schedule stays (D48)", async () => {
    await change([role('logs', ids.datadog)], { triage: TRIAGE_ON });
    const other = { ...developer, memberId: teammate };

    await expect(
      projects.change(other, projectId, {
        connections: [],
        memberId: teammate,
        triageWithoutLogs: new TriageNeedsLogs('checkout'),
        triage: TRIAGE_OFF,
      }),
    ).rejects.toThrow();
    expect(await projects.findListing(other, projectId)).toBeNull();
    expect(
      (await projects.findListing({ ...developer, memberId: developerId }, projectId))
        ?.triageSchedule,
    ).toMatchObject({ enabled: true, intervalHours: 6 });
    expect(await db.prisma.triageSchedule.count({ where: { memberId: teammate } })).toBe(0);
  });

  test("Given the member's enabled project, when a teammate's code host credential is checked, then it is checked on none of the member's repositories: each member's own (D48)", async () => {
    await db.prisma.project.update({ where: { id: projectId }, data: { enabled: true } });

    expect(await connectors.enabledCodeHostRepo(developer, 'bitbucket')).not.toBeNull();
    // A project on another code host is not one to check this one's credential on.
    expect(await connectors.enabledCodeHostRepo(developer, 'another-host')).toBeNull();
    expect(
      await connectors.enabledCodeHostRepo({ ...developer, memberId: teammate }, 'bitbucket'),
    ).toBeNull();
  });

  test('Given a change that turns the triage on and another that removes the logs, when both run at once, then the project never ends with its triage on and no logs', async () => {
    await change([role('logs', ids.datadog)]);

    await Promise.allSettled([change([], { triage: TRIAGE_ON }), change([role('logs', null)])]);

    const broken = await db.prisma.triageSchedule.count({
      where: { projectId, enabled: true, project: { connectors: { none: { role: 'logs' } } } },
    });
    expect(broken).toBe(0);
  });

  test('Given a connector a project uses, when it is deleted, then PostgreSQL keeps it and the delete says so; once unused, it goes', async () => {
    await change([role('documentation', ids.atlassian)]);

    expect((await connectors.findById(developer, ids.atlassian))?.usedBy).toEqual(['checkout']);
    expect(await connectors.delete(developer, ids.atlassian)).toBe(false);

    await change([role('documentation', null)]);
    expect(await connectors.delete(developer, ids.atlassian)).toBe(true);
    ids.atlassian = (
      await db.prisma.connector.create({
        data: {
          ...developer,
          key: 'atlassian',
          name: 'atlassian',
          description: '',
          kind: 'mcp',
          authMode: 'credential',
          authScheme: 'basic',
          builtIn: true,
        },
        select: { id: true },
      })
    ).id;
  });

  test('Given a Tickets row without a project key, or a key on another role, when it is written, then PostgreSQL refuses it', async () => {
    await expect(change([{ ...tickets(), projectKey: null }])).rejects.toThrow();
    await expect(change([{ ...role('logs', ids.datadog), projectKey: 'PAYX' }])).rejects.toThrow();
  });

  test('Given a Documentation with its two pages, when the project is changed, then its record names them; with none, they are none', async () => {
    await change([
      { ...role('documentation', ids.atlassian), adrLocation: ADRS, domainLocation: DOMAIN },
    ]);

    expect(
      (await projects.findRecord(developer, projectId))?.connectors.documentation,
    ).toMatchObject({
      connectorKey: 'atlassian',
      adrLocation: ADRS,
      domainLocation: DOMAIN,
    });

    await change([{ ...role('documentation', ids.atlassian), adrLocation: ADRS }]);

    expect(
      (await projects.findRecord(developer, projectId))?.connectors.documentation,
    ).toMatchObject({
      adrLocation: ADRS,
      domainLocation: null,
    });
  });

  test('Given a page on a Tickets or a Logs row, when it is written, then PostgreSQL refuses it: the pages are the Documentation’s', async () => {
    await expect(change([{ ...tickets(), adrLocation: ADRS }])).rejects.toThrow();
    await expect(
      change([{ ...role('logs', ids.datadog), domainLocation: DOMAIN }]),
    ).rejects.toThrow();
    expect((await projects.findRecord(developer, projectId))?.connectors).toMatchObject({
      tickets: null,
      logs: null,
    });
  });
});
