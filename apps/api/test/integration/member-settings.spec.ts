import { RunnerOwnersService } from '../../src/runners/runner-owners.service';
import { HarnessLoginUtils } from '../../src/harnesses/utils/harness-login.utils';
import { OptionalUtils as OwnersOptionalUtils } from '../../src/common/utils/optional.utils';
import { createPerson, createOrganization } from './tenant-rows';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { ActorMapper } from '../../src/actors/actor.mapper';
import { ActorsService } from '../../src/actors/actors.service';
import { PrismaActorRepository } from '../../src/actors/prisma/prisma-actor.repository';
import { ActorRulesUtils } from '../../src/actors/utils/actor-rules.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import type { HarnessDescriptor } from '../../src/harnesses/descriptors/harness-descriptor.port';
import { HarnessMapper } from '../../src/harnesses/harness.mapper';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import { HarnessesService } from '../../src/harnesses/harnesses.service';
import { PrismaHarnessRepository } from '../../src/harnesses/prisma/prisma-harness.repository';
import { HarnessCatalogueUtils } from '../../src/harnesses/utils/harness-catalogue.utils';
import { HarnessReadinessUtils } from '../../src/harnesses/utils/harness-readiness.utils';
import { HarnessSelectionUtils } from '../../src/harnesses/utils/harness-selection.utils';
import type {
  HarnessReport,
  HarnessServer,
} from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { HarnessUsageUtils } from '../../src/harnesses/utils/harness-usage.utils';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';
import { RunnerAskUtils } from '../../src/harnesses/utils/runner-ask.utils';
import { runnerLinkOver, type RunnerLinkFixture } from '../runners/runner-owners-fixtures';
import type { RunnerAsk } from '../../src/runners/runners.interface';
import type { CurrentMember } from '../../src/members/members.interface';
import { OrganizationAdminGuard } from '../../src/members/organization-admin.guard';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';
import { SettingMapper } from '../../src/settings/setting.mapper';
import { SettingsService } from '../../src/settings/settings.service';
import { WorkspaceRulesUtils } from '../../src/settings/utils/workspace-rules.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaMemberSettingRepository } from '../../src/settings/prisma/prisma-member-setting.repository';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { runRepositoriesOver } from '../runs/run-repositories';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { ResolverSlotsUtils } from '../../src/actors/utils/resolver-slots.utils';
import {
  addMember,
  createProject,
  migratedDatabase,
  currentMember,
  type TestDatabase,
  tenancyOver,
} from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// A member's settings on a migrated PostgreSQL database: their harness, models and folder their own
// (D44, D45), the Runner's reports of the harness — each member's own, one checked earlier arriving
// late not recorded, Check asked of a connected Runner or refused `RUNNER_OFFLINE` —,
// `REPOS_ROOT_NOT_ABSOLUTE`; each member's resolvers under the organization's number (D41, D58,
// D72: `RESOLVERS_ABOVE_MAXIMUM`, `RESOLVERS_BUSY`, an admin's lowering never refused); and what is
// the machine's is the person's while a tenant keeps its choices (D179).
let db: TestDatabase;
let harnesses: HarnessesService;
let settings: SettingsService;
let actors: ActorsService;
let developer: CurrentMember; // admin of the development organization
let bea: CurrentMember; // a member of the development organization, no admin
let stranger: CurrentMember; // the admin of another organization

// A harness the API schedules on, by key: what it knows of one without running it.
const descriptorOf = (key: string) => ({ key, readsUsage: false }) as unknown as HarnessDescriptor;

const CHECKED_AT = '2026-10-10T08:00:00.000Z';
let checks = 0;

// A Runner's report of Claude Code on Bea's machine, ready unless said otherwise, each checked a
// second after the one before: a report checked earlier than the one recorded is never recorded.
const reportOf = (change: Partial<HarnessReport> = {}): HarnessReport => {
  checks += 1;
  // A field the change names wins, null included; one it leaves out takes the ready report's.
  const {
    key = 'claude',
    binaryPath = '/opt/bea/claude',
    version = '2.1.295 (Claude Code)',
    ok = true,
    message = 'Ready: logged in as bea@example.com',
    servers = [],
    checkedAt = new Date(Date.parse(CHECKED_AT) + checks * 1_000).toISOString(),
  } = change;
  return { key, binaryPath, version, ok, message, servers, checkedAt };
};

// What the member's Runner on the ThinkPad reports, answering the ask given (none by default).
const report = (
  member: CurrentMember,
  reports: HarnessReport[],
  askedAt: Date | null = null,
  machine = 'ThinkPad',
): Promise<void> => harnesses.recordReports(member.userId, { reports, askedAt, machine });

// What the dashboard asked of the members' Runners: Bea's is connected, the seed member's is not.
let asked: RunnerAsk[] = [];
let link: RunnerLinkFixture;

const harnessView = async (member: CurrentMember, key: string) => {
  const view = (await harnesses.list(member)).find((harness) => harness.key === key);
  return view ?? expect.unreachable(`no harness ${key}`);
};

beforeAll(async () => {
  db = await migratedDatabase();
  const registry = new HarnessDescriptors([descriptorOf('claude'), descriptorOf('other')]);
  const mapper = new HarnessMapper(
    new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
    new JsonUtils(),
    new HarnessCatalogueUtils(),
    new HarnessLoginUtils(),
  );
  const repository = new PrismaHarnessRepository(
    db.prisma,
    mapper,
    db.transactions,
    new PrismaErrorsUtils(),
  );
  // Whose a member's work's Runner is, over the real members (D175).
  const owners = new RunnerOwnersService(tenancyOver(db.prisma).members, new OwnersOptionalUtils());
  link = runnerLinkOver(undefined, owners);
  const { presence } = link;
  asked = link.asked;
  const answers = new RunnerAnswerUtils();
  harnesses = new HarnessesService(
    repository,
    mapper,
    registry,
    {
      harnessApiKey: () => Promise.resolve(null),
      storedForHarness: () => Promise.resolve(null),
      saveForHarness: () => Promise.resolve(),
    } as unknown as CredentialsService,
    new HarnessUsageService(
      repository,
      registry,
      presence,
      owners,
      new HarnessUsageUtils(),
      answers,
    ),
    new HarnessReadinessUtils(new CredentialExpiryUtils(new DateFormatUtils())),
    new HarnessSelectionUtils(),
    new RunnerAskUtils(),
    answers,
    presence,
    owners,
    new HarnessCatalogueUtils(),
    db.config,
  );
  await harnesses.ensureDefaults();
  await db.prisma.harness.create({
    data: { key: 'other', name: 'Other', description: 'A second harness', available: true },
  });
  const settingMapper = new SettingMapper();
  // One unit of work for every repository, as PrismaModule provides it: a transaction one opens, the
  // others join.
  const transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  settings = new SettingsService(
    new PrismaMemberSettingRepository(db.prisma, settingMapper, transactions),
    settingMapper,
    new WorkspaceRulesUtils(),
    tenancyOver(db.prisma).members,
  );
  actors = new ActorsService(
    new PrismaActorRepository(db.prisma, new ActorMapper(), transactions),
    new ActorMapper(),
    settings,
    transactions,
    new ActorRulesUtils(new ResolverSlotsUtils()),
  );
  await actors.ensureDefaults();
  developer = await currentMember(db.prisma, DEVELOPMENT_SEED.memberId);
  bea = await currentMember(db.prisma, await addMember(db.prisma, 'bea'));
  link.arrive({ runnerId: 'runner-bea', userId: bea.userId, name: 'ThinkPad' });
  const other = await createOrganization(db.prisma, { name: 'Other' });
  const user = await createPerson(db.prisma, { email: 'stranger@example.com', name: 'Stranger' });
  const member = await db.prisma.member.create({
    data: { tenantId: other.id, tenantKind: 'organization', userId: user.id, role: 'admin' },
    select: { id: true },
  });
  stranger = await currentMember(db.prisma, member.id);
}, 60_000);

afterAll(() => db.close());

describe("A member's harness, models and folder are their own (D44, D45), on a migrated PostgreSQL database", () => {
  test('Given two members who changed nothing, when they read the harnesses, then each runs on the default one (Claude Code), with the account login and the default model', async () => {
    for (const member of [developer, bea]) {
      expect(await harnessView(member, 'claude')).toMatchObject({
        selected: true,
        configuration: { binaryPath: null, authMode: 'account' },
      });
      expect((await harnessView(member, 'other')).selected).toBe(false);
      expect((await harnesses.selected(member))?.configuration.defaultModelKey).toBe(
        'claude-opus-5-5',
      );
    }
  });

  test('Given a member who selects another harness and sets its CLI, when the other member reads them, then theirs are unchanged', async () => {
    const other = await harnessView(bea, 'other');

    await harnesses.select(other.id, bea);
    await harnesses.updateConfiguration(other.id, { binaryPath: '/opt/other' }, bea);

    expect(await harnessView(bea, 'other')).toMatchObject({
      selected: true,
      configuration: { binaryPath: '/opt/other' },
    });
    expect((await harnessView(bea, 'claude')).selected).toBe(false);
    expect((await harnesses.selected(bea))?.key).toBe('other');
    expect(await harnessView(developer, 'other')).toMatchObject({
      selected: false,
      configuration: { binaryPath: null },
    });
    expect((await harnesses.selected(developer))?.key).toBe('claude');
  });

  test('Given a member who selects back the first harness, when they read them, then one harness only is selected for them', async () => {
    await harnesses.select((await harnessView(bea, 'claude')).id, bea);

    expect((await harnesses.list(bea)).filter((harness) => harness.selected)).toHaveLength(1);
    expect(
      await db.prisma.harnessConfiguration.count({
        where: { memberId: bea.memberId, selected: true },
      }),
    ).toBe(1);
  });

  test("Given two members whose Runners reported the harness on their machines, when each reads it and a run of theirs is prepared, then each reads their own report, with its machine and servers, and the other's is untouched", async () => {
    const claude = (await harnessView(bea, 'claude')).id;
    const servers: HarnessServer[] = [{ name: 'claude.ai Datadog', status: 'needs_login' }];
    const checked = reportOf({ servers });

    await report(bea, [checked]);

    expect((await harnessView(bea, 'claude')).configuration).toMatchObject({
      status: 'ok',
      statusMessage: 'Ready: logged in as bea@example.com',
      version: '2.1.295 (Claude Code)',
      resolvedBinaryPath: '/opt/bea/claude',
      checkedAt: checked.checkedAt,
      checkedOn: 'ThinkPad',
      answer: 'none',
    });
    expect(await harnesses.readiness(bea)).toMatchObject({
      ok: true,
      harnessId: claude,
      binaryPath: '/opt/bea/claude',
      servers,
    });
    expect((await harnessView(developer, 'claude')).configuration).toMatchObject({
      status: 'unknown',
      statusMessage: 'Not checked yet: your machine checks it when it connects',
      checkedOn: null,
    });
    expect(await harnesses.readiness(developer)).toMatchObject({ ok: false, servers: [] });
  });

  test('Given reports of a CLI not found, of one not logged in, and of a harness the catalogue does not have, when they are read, then the first names the path the member set, the second says what the Runner found, and the third is not recorded', async () => {
    const claude = (await harnessView(bea, 'claude')).id;
    await harnesses.updateConfiguration(claude, { binaryPath: '/opt/bea/missing' }, bea);
    const rows = () => db.prisma.harnessConfiguration.count({ where: { memberId: bea.memberId } });
    const before = await rows();

    await report(bea, [
      reportOf({ binaryPath: null, ok: false, message: 'not found' }),
      reportOf({ key: 'a-cli-of-no-catalogue' }),
    ]);
    const after = await rows();
    const missing = (await harnessView(bea, 'claude')).configuration;
    await report(bea, [
      reportOf({ ok: false, message: 'Claude Code is not logged in: run claude and use /login' }),
    ]);

    expect(missing).toMatchObject({
      status: 'error',
      statusMessage:
        'Claude Code not found at /opt/bea/missing: fix the path, or clear it to detect it',
    });
    expect(await harnesses.readiness(bea)).toMatchObject({
      ok: false,
      message: 'Claude Code is not logged in: run claude and use /login',
    });
    expect(after).toBe(before);
    await harnesses.updateConfiguration(claude, { binaryPath: null }, bea);
  });

  test('Given a member on the API key with none stored, when their Runner reports the CLI ready, then the API refuses it: the key is its to judge', async () => {
    const claude = (await harnessView(bea, 'claude')).id;
    await harnesses.updateConfiguration(claude, { authMode: 'api_key' }, bea);

    await report(bea, [reportOf()]);

    expect(await harnesses.readiness(bea)).toMatchObject({
      ok: false,
      message: 'No API key: add one, or switch to the account login',
      apiKey: null,
    });
    await harnesses.updateConfiguration(claude, { authMode: 'account' }, bea);
  });

  test('Given a report recorded, when one checked earlier arrives late, then it is not recorded; and one whose servers could not be listed keeps the servers reported before', async () => {
    const servers: HarnessServer[] = [{ name: 'claude.ai Datadog', status: 'connected' }];
    const earlier = reportOf({ message: 'Ready: an old check' });
    const newer = reportOf({ servers });

    await report(bea, [newer]);
    await report(bea, [earlier]);
    const kept = (await harnessView(bea, 'claude')).configuration;
    await report(bea, [reportOf({ message: 'Ready: listed nothing', servers: null })]);

    expect(kept).toMatchObject({ checkedAt: newer.checkedAt, statusMessage: newer.message });
    expect(await harnesses.readiness(bea)).toMatchObject({
      message: 'Ready: listed nothing',
      servers,
    });
  });

  test("Given Check, when the member's Runner is connected, then it is asked with the API's time and the harness awaits a report that answers that ask — one of a check started before does not; not connected, Check is refused RUNNER_OFFLINE and nothing is awaited", async () => {
    const claude = (await harnessView(bea, 'claude')).id;
    asked.length = 0;

    await harnesses.check(claude, bea);
    const askedAt = asked[0]?.askedAt ?? null;
    const waiting = (await harnessView(bea, 'claude')).configuration.answer;
    await report(bea, [reportOf()], new Date(Date.parse(CHECKED_AT)));
    const stillWaiting = (await harnessView(bea, 'claude')).configuration.answer;
    await report(bea, [reportOf()], askedAt);
    const developerClaude = (await harnessView(developer, 'claude')).id;

    expect(asked).toEqual([
      {
        userId: bea.userId,
        tenantId: bea.tenantId,
        request: 'check',
        askedAt: expect.any(Date) as Date,
        worktree: null,
      },
    ]);
    expect(waiting).toBe('waiting');
    expect(stillWaiting).toBe('waiting');
    expect((await harnessView(bea, 'claude')).configuration.answer).toBe('none');
    await expect(harnesses.check(developerClaude, developer)).rejects.toMatchObject({
      code: 'RUNNER_OFFLINE',
    });
    expect((await harnessView(developer, 'claude')).configuration.answer).toBe('none');
  });

  test("Given a change of the CLI or the login, when it is saved, then the member's Runner is asked to check and read the usage again when it is connected, and both are awaited; a default model, an API key, or a Runner not connected asks nothing and awaits nothing", async () => {
    const claude = (await harnessView(bea, 'claude')).id;
    const developerClaude = (await harnessView(developer, 'claude')).id;
    const model = (await harnessView(bea, 'claude')).models[1]?.id ?? null;
    asked.length = 0;

    const changed = await harnesses.updateConfiguration(
      claude,
      { binaryPath: '/opt/bea/claude' },
      bea,
    );
    const requests = asked.map(({ userId, tenantId, request }) => ({ userId, tenantId, request }));
    asked.length = 0;
    await harnesses.updateConfiguration(claude, { defaultModelId: model }, bea);
    await harnesses.saveApiKey(claude, { label: 'Anthropic', apiKey: 'sk-ant-test' }, bea);
    const offline = await harnesses.updateConfiguration(
      developerClaude,
      { binaryPath: '/opt/dev/claude' },
      developer,
    );

    expect(requests).toEqual([
      { userId: bea.userId, tenantId: bea.tenantId, request: 'check' },
      { userId: bea.userId, tenantId: bea.tenantId, request: 'usage' },
    ]);
    expect(changed.configuration.answer).toBe('waiting');
    expect(asked).toEqual([]);
    expect(offline.configuration.answer).toBe('none');
    await harnesses.updateConfiguration(claude, { binaryPath: null, defaultModelId: null }, bea);
    await harnesses.updateConfiguration(developerClaude, { binaryPath: null }, developer);
  });

  // Last of the reports: the row is then dated now, after every report the tests above date.
  test('Given a Runner whose clock runs ahead, when its report arrives, then it is dated no later than its arrival, so that the next report still replaces it', async () => {
    const ahead = reportOf({ checkedAt: '2099-01-01T00:00:00.000Z', message: 'Ready: from 2099' });

    await report(bea, [ahead]);
    const dated = (await harnessView(bea, 'claude')).configuration.checkedAt ?? '';
    await report(bea, [reportOf({ checkedAt: new Date(Date.now() + 60_000).toISOString() })]);

    expect(Date.parse(dated)).toBeLessThanOrEqual(Date.now());
    expect((await harnessView(bea, 'claude')).configuration.statusMessage).toBe(
      'Ready: logged in as bea@example.com',
    );
  });

  test('Given a member who moves to another machine whose clock runs an hour behind, when it reports, then its report replaces the first machine’s at once, and its own older ones are still passed over', async () => {
    const behind = (minutes: number, message: string) =>
      reportOf({
        checkedAt: new Date(Date.now() - (60 + minutes) * 60_000).toISOString(),
        message,
      });

    await report(bea, [behind(0, 'Ready: on the MacBook')], null, 'MacBook');
    const moved = (await harnessView(bea, 'claude')).configuration;
    await report(bea, [behind(5, 'Ready: an old check')], null, 'MacBook');

    expect(moved).toMatchObject({ checkedOn: 'MacBook', statusMessage: 'Ready: on the MacBook' });
    expect((await harnessView(bea, 'claude')).configuration.statusMessage).toBe(
      'Ready: on the MacBook',
    );
  });

  test("Given a member who turns a model off and picks another default, when the other member reads the models, then theirs are all on with the catalogue's default", async () => {
    const claude = await harnessView(developer, 'claude');
    const modelOf = (key: string) => claude.models.find((model) => model.key === key);
    const [first, second] = [modelOf('claude-opus-5-5'), modelOf('claude-sonnet-5-5')];

    await harnesses.updateModel(first?.id ?? '', { enabled: false }, developer);
    await harnesses.updateConfiguration(
      claude.id,
      { defaultModelId: second?.id ?? null },
      developer,
    );

    const mine = await harnessView(developer, 'claude');
    expect(mine.models.find((model) => model.id === first?.id)?.enabled).toBe(false);
    expect(mine.configuration.defaultModelId).toBe(second?.id);
    const theirs = await harnessView(bea, 'claude');
    expect(theirs.models.every((model) => model.enabled)).toBe(true);
    expect(theirs.configuration.defaultModelId).toBe(first?.id);
  });

  test('Given a member who sets their repositories folder, when the other member reads theirs, then it is not set', async () => {
    await settings.updateWorkspace(developer, { reposRoot: '/home/dev/repos' });

    expect(await settings.getWorkspace(developer)).toEqual({
      reposRoot: '/home/dev/repos',
      projectsSource: 'folder',
    });
    expect(await settings.getWorkspace(bea)).toEqual({ reposRoot: null, projectsSource: 'folder' });
    await settings.updateWorkspace(developer, { reposRoot: '' });
    expect(await settings.getWorkspace(developer)).toEqual({
      reposRoot: null,
      projectsSource: 'folder',
    });
  });

  test('Given a relative folder, or one from ~, when a member saves it, then it is refused REPOS_ROOT_NOT_ABSOLUTE and nothing is written', async () => {
    await settings.updateWorkspace(bea, { reposRoot: '/home/bea/repos' });

    for (const reposRoot of ['projects', './projects', '~/projects']) {
      await expect(settings.updateWorkspace(bea, { reposRoot })).rejects.toMatchObject({
        code: 'REPOS_ROOT_NOT_ABSOLUTE',
      });
    }
    expect(await settings.getWorkspace(bea)).toEqual({
      reposRoot: '/home/bea/repos',
      projectsSource: 'folder',
    });
  });
});

describe("Each member's resolvers, up to the organization's number (D41, D58, D72)", () => {
  const resolverOf = async (member: CurrentMember) => {
    const view = (await actors.list(member)).find((actor) => actor.type === 'resolver');
    return view ?? expect.unreachable('no resolver');
  };
  const sessionOn = async (
    member: CurrentMember,
    actorId: string,
    projectId: string,
    slot: number,
    status: 'queued' | 'running',
  ) =>
    db.prisma.run.create({
      data: {
        tenantId: member.tenantId,
        memberId: member.memberId,
        actorId,
        slot,
        projectId,
        trigger: 'manual',
        status,
      },
      select: { id: true },
    });

  beforeEach(async () => {
    await db.prisma.memberSettings.updateMany({ data: { resolverSlots: null } });
  });

  test('Given an admin who raises the maximum, when the members read their resolvers, then those who set none run the maximum, and another organization still its own', async () => {
    const resolver = await resolverOf(developer);

    await actors.updateConfiguration(developer, resolver.id, { instances: 3 });

    expect(await resolverOf(developer)).toMatchObject({ instances: 3, slots: 3 });
    expect(await resolverOf(bea)).toMatchObject({ instances: 3, slots: 3 });
    expect(await resolverOf(stranger)).toMatchObject({ instances: 1, slots: 1 });
  });

  test('Given a maximum of 3, when a member sets their own, then 2 and 3 are theirs, a colleague is untouched, and 4 is refused RESOLVERS_ABOVE_MAXIMUM', async () => {
    const resolver = await resolverOf(developer);
    await actors.updateConfiguration(developer, resolver.id, { instances: 3 });

    await actors.updateSlots(bea, resolver.id, { slots: 2 });
    const lowered = await resolverOf(bea);
    await actors.updateSlots(bea, resolver.id, { slots: 3 });

    expect(lowered).toMatchObject({ instances: 3, slots: 2 });
    expect(await resolverOf(bea)).toMatchObject({ slots: 3 });
    expect(await resolverOf(developer)).toMatchObject({ slots: 3 });
    await expect(actors.updateSlots(bea, resolver.id, { slots: 4 })).rejects.toMatchObject({
      code: 'RESOLVERS_ABOVE_MAXIMUM',
    });
  });

  test("Given a session of a member queued or running on a resolver their lowering turns off, when they lower, then it is refused RESOLVERS_BUSY naming it, and nothing changes; a colleague's session there does not count, and once theirs ended the lowering passes", async () => {
    const resolver = await resolverOf(developer);
    await actors.updateConfiguration(developer, resolver.id, { instances: 3 });
    const { id: projectId } = await createProject(db.prisma, 'busy-resolvers');
    const running = await sessionOn(bea, resolver.id, projectId, 3, 'running');
    await sessionOn(developer, resolver.id, projectId, 2, 'queued');

    await expect(actors.updateSlots(bea, resolver.id, { slots: 2 })).rejects.toMatchObject({
      code: 'RESOLVERS_BUSY',
      message: expect.stringMatching(/^Your resolver 3 /),
    });
    expect(await resolverOf(bea)).toMatchObject({ slots: 3 });
    await actors.updateSlots(developer, resolver.id, { slots: 2 });
    const colleague = await resolverOf(developer);

    await db.prisma.run.update({ where: { id: running.id }, data: { status: 'succeeded' } });
    await actors.updateSlots(bea, resolver.id, { slots: 2 });

    expect(colleague).toMatchObject({ slots: 2 });
    expect(await resolverOf(bea)).toMatchObject({ slots: 2 });
    await db.prisma.run.deleteMany({ where: { projectId } });
  });

  test('Given a session of a member waiting on a resolver they turned off already, when they lower further, then it does not refuse them, nor names it: only the resolvers the lowering turns off count', async () => {
    const resolver = await resolverOf(developer);
    await actors.updateConfiguration(developer, resolver.id, { instances: 3 });
    const { id: projectId } = await createProject(db.prisma, 'resolvers-off-already');
    await actors.updateSlots(bea, resolver.id, { slots: 2 });
    await sessionOn(bea, resolver.id, projectId, 3, 'queued');

    await actors.updateSlots(bea, resolver.id, { slots: 1 });
    const lowered = await resolverOf(bea);
    await actors.updateSlots(bea, resolver.id, { slots: 2 });
    await sessionOn(bea, resolver.id, projectId, 2, 'running');

    expect(lowered).toMatchObject({ slots: 1 });
    await expect(actors.updateSlots(bea, resolver.id, { slots: 1 })).rejects.toMatchObject({
      code: 'RESOLVERS_BUSY',
      message:
        'Your resolver 2 still has a session queued or running: lower your resolvers once it ends',
    });
    await db.prisma.run.deleteMany({ where: { projectId } });
  });

  test('Given members at 3 and an admin lowering the maximum to 2 while a session runs on a resolver 3, when it is lowered, then it is never refused, the member above is brought down, and raising it again leaves them at 2 while a member who set none follows it', async () => {
    const resolver = await resolverOf(developer);
    await actors.updateConfiguration(developer, resolver.id, { instances: 3 });
    await actors.updateSlots(bea, resolver.id, { slots: 3 });
    const { id: projectId } = await createProject(db.prisma, 'maximum-lowered');
    await sessionOn(bea, resolver.id, projectId, 3, 'running');

    await actors.updateConfiguration(developer, resolver.id, { instances: 2 });
    const lowered = [await resolverOf(bea), await resolverOf(developer)];
    await actors.updateConfiguration(developer, resolver.id, { instances: 4 });

    expect(lowered).toEqual([
      expect.objectContaining({ instances: 2, slots: 2 }),
      expect.objectContaining({ instances: 2, slots: 2 }),
    ]);
    expect(await resolverOf(bea)).toMatchObject({ instances: 4, slots: 2 });
    expect(await resolverOf(developer)).toMatchObject({ instances: 4, slots: 4 });
    await db.prisma.run.deleteMany({ where: { projectId } });
  });

  test('Given PostgreSQL, when a member is given 0 resolvers, then it is refused', async () => {
    await expect(
      db.prisma.memberSettings.upsert({
        where: { memberId: bea.memberId },
        create: { memberId: bea.memberId, resolverSlots: 0 },
        update: { resolverSlots: 0 },
      }),
    ).rejects.toThrow();
  });

  test('Given a member who is no admin, when they call the route of the resolvers, then the guard refuses them NOT_AN_ORGANIZATION_ADMIN; an admin passes', () => {
    const guard = new OrganizationAdminGuard(new MemberRolesUtils());
    const contextOf = (member: CurrentMember) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ member }) }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(contextOf(bea))).toThrow(
      expect.objectContaining({ code: 'NOT_AN_ORGANIZATION_ADMIN' }),
    );
    expect(guard.canActivate(contextOf(developer))).toBe(true);
  });

  test("Given members of two organizations, when the queue reads the resolver, then each member gets their own number below their organization's, and a queued run its owner's", async () => {
    const runs = runRepositoriesOver({
      prisma: db.prisma,
      writer: db.writer,
      projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
      transactions: new PrismaTransactions(
        db.prisma,
        new PrismaErrorsUtils(),
        new TransactionPauseUtils(),
      ),
    });
    const resolver = await resolverOf(developer);
    await actors.updateConfiguration(developer, resolver.id, { instances: 3 });
    await actors.updateSlots(developer, resolver.id, { slots: 2 });
    await actors.updateConfiguration(stranger, resolver.id, { instances: 4 });

    expect((await runs.queue.findActor('resolver', developer))?.configuration).toEqual({
      instances: 2,
    });
    expect((await runs.queue.findActor('resolver', bea))?.configuration).toEqual({ instances: 3 });
    expect((await runs.queue.findActor('resolver', stranger))?.configuration).toEqual({
      instances: 4,
    });
    expect((await runs.queue.findActor('triage', bea))?.configuration).toEqual({ instances: 1 });

    const { id: projectId } = await createProject(db.prisma, 'resolvers');
    await runs.lifecycle.create({
      owner: developer,
      projectId,
      actorId: resolver.id,
      slot: 1,
      trigger: 'manual',
    });
    expect(
      (await runs.queue.queued()).map((run) => [run.ownerName, run.actor.configuration]),
    ).toEqual([['developer@localhost', { instances: 2 }]]);
    // and the least busy resolver is counted on the member's own sessions only (D58)
    await runs.lifecycle.create({
      owner: bea,
      projectId,
      actorId: resolver.id,
      slot: 2,
      trigger: 'manual',
    });
    expect(await runs.queue.loadBySlot(developer, resolver.id)).toEqual([{ slot: 1, count: 1 }]);
    expect(await runs.queue.loadBySlot(bea, resolver.id)).toEqual([{ slot: 2, count: 1 }]);
    await db.prisma.run.deleteMany({ where: { projectId } });
  });
});

describe("What is the machine's is the person's, a tenant keeps its choices (D179)", () => {
  // Bea in her own tenant (D174): the same person, the same machine.
  const alone = async (): Promise<CurrentMember> => {
    const { tenantId } = await db.prisma.member.findFirstOrThrow({
      where: { userId: bea.userId, tenantKind: 'personal' },
      select: { tenantId: true },
    });
    const access = await tenancyOver(db.prisma).members.accessOf(bea.userId, tenantId);
    return access?.member ?? Promise.reject(new Error('Bea has no tenant of her own'));
  };

  test("Given a report of Bea's Runner, when each tenant of hers reads the harness, then both read the same check — its path, version and status —, while the login and the default model stay each tenant's", async () => {
    const own = await alone();
    const claude = (await harnessView(bea, 'claude')).id;
    await harnesses.updateConfiguration(claude, { authMode: 'account' }, bea);
    await harnesses.updateConfiguration(claude, { authMode: 'api_key' }, own);

    await report(bea, [reportOf()]);

    const inOrganization = (await harnessView(bea, 'claude')).configuration;
    const inOwn = (await harnessView(own, 'claude')).configuration;
    expect(inOwn).toMatchObject({
      resolvedBinaryPath: inOrganization.resolvedBinaryPath,
      version: inOrganization.version,
      checkedAt: inOrganization.checkedAt,
      checkedOn: 'ThinkPad',
      authMode: 'api_key',
    });
    expect(inOrganization.authMode).toBe('account');
    await harnesses.updateConfiguration(claude, { authMode: 'account' }, own);
  });

  test("Given the logins of Bea's tenants, when her Runner reads its configuration, then it checks with the account unless every tenant of hers set an API key", async () => {
    const own = await alone();
    const claude = (await harnessView(bea, 'claude')).id;
    const owners = [bea, own].map(({ tenantId, memberId }) => ({ tenantId, memberId }));
    const loginOf = async () =>
      (await harnesses.configuredBinaries(bea.userId, owners)).find(({ key }) => key === 'claude')
        ?.authMode;

    await harnesses.updateConfiguration(claude, { authMode: 'api_key' }, own);
    const oneByKey = await loginOf();
    await harnesses.updateConfiguration(claude, { authMode: 'api_key' }, bea);
    const everyByKey = await loginOf();
    await harnesses.updateConfiguration(claude, { authMode: 'account' }, bea);
    await harnesses.updateConfiguration(claude, { authMode: 'account' }, own);

    expect([oneByKey, everyByKey]).toEqual(['account', 'api_key']);
  });

  test("Given a folder set in one tenant of Bea's, when another reads her workspace, then it is the same folder — her machine's —, while where the projects come from stays each tenant's", async () => {
    const own = await alone();

    await settings.updateWorkspace(bea, { reposRoot: '/Users/bea/repos' });

    expect(await settings.getWorkspace(own)).toMatchObject({ reposRoot: '/Users/bea/repos' });
    expect(await settings.reposRootOf(bea.userId)).toBe('/Users/bea/repos');
    await settings.updateWorkspace(own, { reposRoot: '' });
    expect(await settings.getWorkspace(bea)).toMatchObject({ reposRoot: null });
  });
});
