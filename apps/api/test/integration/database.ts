import { createPerson } from './tenant-rows';
import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inject } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEventMapper } from '../../src/domain-events/domain-event.mapper';
import { DomainEventsService } from '../../src/domain-events/domain-events.service';
import { PrismaDomainEventRepository } from '../../src/domain-events/prisma/prisma-domain-event.repository';
import { PrismaDomainEventWriter } from '../../src/domain-events/prisma/prisma-domain-event.writer';
import { DomainEventsUtils } from '../../src/domain-events/utils/domain-events.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { AppConfig } from '../../src/config/config.interface';
import {
  CREDENTIALS_KEY_FILE,
  DATABASE_POOL_SIZE_DEFAULT,
} from '../../src/config/config.constants';
import { ConcurrencyGate } from '../../src/common/concurrency-gate';
import { PrismaService } from '../../src/prisma/prisma.service';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PeopleService } from '../../src/people/people.service';
import { DevelopmentSeedService } from '../../src/tenancy/development-seed.service';
import { MemberMapper } from '../../src/members/member.mapper';
import { MembersService } from '../../src/members/members.service';
import { TenantSettingsMapper } from '../../src/tenant-settings/tenant-settings.mapper';
import { TenantSettingsService } from '../../src/tenant-settings/tenant-settings.service';
import { PrismaTenantSettingsRepository } from '../../src/tenant-settings/prisma/prisma-tenant-settings.repository';
import { OrganizationMapper } from '../../src/organizations/organization.mapper';
import { OrganizationsService } from '../../src/organizations/organizations.service';
import { PrismaMemberRepository } from '../../src/members/prisma/prisma-member.repository';
import { PrismaOrganizationRepository } from '../../src/organizations/prisma/prisma-organization.repository';
import { PrismaTeamRepository } from '../../src/teams/prisma/prisma-team.repository';
import { PrismaUserRepository } from '../../src/users/prisma/prisma-user.repository';
import { PrismaTenantRepository } from '../../src/tenants/prisma/prisma-tenant.repository';
import { TenantMapper } from '../../src/tenants/tenant.mapper';
import { TenantsService } from '../../src/tenants/tenants.service';
import { PrismaTeamMemberships } from '../../src/teams/prisma/prisma-team-memberships';
import { TeamMapper } from '../../src/teams/team.mapper';
import { TeamsService } from '../../src/teams/teams.service';
import { TeamRulesUtils } from '../../src/teams/utils/team-rules.utils';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';
import { PrismaRunnerRepository } from '../../src/runners/prisma/prisma-runner.repository';
import { RunnerMapper } from '../../src/runners/runner.mapper';
import { RunnerOwnersService } from '../../src/runners/runner-owners.service';
import type { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import type { RunnerStreamsService } from '../../src/runners/runner-streams.service';
import { runnerLinkOver, type RunnerLinkFixture } from '../runners/runner-owners-fixtures';
import type { PairedRunnerRef } from '../../src/runners/runners.interface';
import { RunnersService } from '../../src/runners/runners.service';
import { RunnerSecretsUtils } from '../../src/runners/utils/runner-secrets.utils';
import { RunnerProtocolUtils } from '../../src/runners/utils/runner-protocol.utils';
import { RunnerWaitUtils } from '../../src/runners/utils/runner-wait.utils';
import { PrismaMemberSettingRepository } from '../../src/settings/prisma/prisma-member-setting.repository';
import { SettingMapper } from '../../src/settings/setting.mapper';
import { SettingsService } from '../../src/settings/settings.service';
import { WorkspaceRulesUtils } from '../../src/settings/utils/workspace-rules.utils';
import type { CurrentMember } from '../../src/members/members.interface';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { UserMapper } from '../../src/users/user.mapper';
import { UsersService } from '../../src/users/users.service';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { IdentityRequest, OwnerRef } from '../../src/tenancy/tenancy.interface';
import { TEST_DEV_PASSWORD, TEST_EDGE_CONFIG, testSecretTokens } from '../common/test-config';
import { PasswordUtils } from '../../src/users/utils/password.utils';
import { SignInsService } from '../../src/sign-ins/sign-ins.service';
import { PrismaSignInRepository } from '../../src/sign-ins/prisma/prisma-sign-in.repository';
import { SignInMapper } from '../../src/sign-ins/sign-in.mapper';
import { SignInCookieUtils } from '../../src/sign-ins/utils/sign-in-cookie.utils';
import { SignInCredentialUtils } from '../../src/sign-ins/utils/sign-in-credential.utils';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { SignInUseUtils } from '../../src/sign-ins/utils/sign-in-use.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { AuthFailuresService } from '../../src/rate-limit/auth-failures.service';
import { FailureWindowUtils } from '../../src/rate-limit/utils/failure-window.utils';
import { ClientAddressUtils } from '../../src/rate-limit/utils/client-address.utils';
import { PasswordLinksService } from '../../src/password-links/password-links.service';
import { PrismaPasswordLinkRepository } from '../../src/password-links/prisma/prisma-password-link.repository';
import { PasswordLinkMapper } from '../../src/password-links/password-link.mapper';
import { PasswordLinkRulesUtils } from '../../src/password-links/utils/password-link-rules.utils';
import { BuiltinPromptBlocksService } from '../../src/custom-prompts/prompt-blocks/builtin-prompt-blocks.service';
import { PrismaBuiltinPromptBlockRepository } from '../../src/custom-prompts/prompt-blocks/prisma/prisma-builtin-prompt-block.repository';
import { PromptBlockMapper } from '../../src/custom-prompts/prompt-blocks/prompt-block.mapper';
import { CustomPromptRulesUtils } from '../../src/custom-prompts/utils/custom-prompt-rules.utils';
import { PromptBlockRulesUtils } from '../../src/custom-prompts/utils/prompt-block-rules.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';
import { databaseUrlOf, onServer, templateOf } from './databases';
import { EntitlementsService } from '../../src/entitlements/entitlements.service';
import { PrismaUserEntitlementRepository } from '../../src/entitlements/prisma/prisma-user-entitlement.repository';
import { UserEntitlementMapper } from '../../src/entitlements/user-entitlement.mapper';

// The outbox of a test: it never dispatches by itself, so a test reads what a write left pending.
class HeldDomainEvents extends DomainEventsService {
  override dispatch(): void {}
}

// A database of a suite's own and what the integration specs build on it (D113):
// `migratedDatabase()`, a copy of the run's template with a temporary data directory for its secret
// key, its outbox held and its one unit of work; the development seed's person and the other
// members a test acts as; the real services of the tenancy, the users, the sign-ins, the password
// links and the Runners on it. Never the development database nor its data directory.
export interface TestDatabase {
  prisma: PrismaService;
  // The configuration the service would run with on this file: its data directory and secret key.
  config: AppConfig;
  outbox: PrismaDomainEventRepository;
  // The one unit of work of the file, as PrismaModule provides one to every module: a repository that
  // joins a transaction another opened must be built on it.
  transactions: PrismaTransactions;
  writer: PrismaDomainEventWriter;
  close: () => Promise<void>;
}

// A fresh database, a copy of the template every migration was applied to once by `prisma migrate
// deploy` (global-setup.ts), as `npm run dev` applies them; and a temporary data directory for its
// secret key. Never the development database nor its data directory.
export const migratedDatabase = async ({ seeded = true } = {}): Promise<TestDatabase> => {
  const dir = mkdtempSync(join(tmpdir(), 'atw-integration-'));
  const server = inject('databaseServerUrl');
  const runPrefix = inject('testDatabasePrefix');
  const name = `${runPrefix}${randomUUID().replaceAll('-', '')}`;
  await onServer(server, `CREATE DATABASE "${name}" TEMPLATE "${templateOf(runPrefix)}"`);
  const databaseUrl = databaseUrlOf(server, name);
  const config: AppConfig = {
    environment: 'development',
    devUserEmail: 'developer@localhost',
    devPassword: TEST_DEV_PASSWORD,
    dataDir: dir,
    credentialsKey: { kind: 'file', path: join(dir, CREDENTIALS_KEY_FILE) },
    databaseUrl,
    databasePoolSize: DATABASE_POOL_SIZE_DEFAULT,
    harnessApiUrl: null,
    host: '127.0.0.1',
    port: 0,
    localSecret: null,
    dashboardDevPorts: TEST_EDGE_CONFIG.dashboardDevPorts,
    dashboardUrl: TEST_EDGE_CONFIG.dashboardUrl,
    dashboardOrigins: TEST_EDGE_CONFIG.dashboardOrigins,
    controlPlaneUrl: TEST_EDGE_CONFIG.controlPlaneUrl,
    publicHosts: TEST_EDGE_CONFIG.publicHosts,
    tokenKey: TEST_EDGE_CONFIG.tokenKey,
    platformToken: TEST_EDGE_CONFIG.platformToken,
    mailer: TEST_EDGE_CONFIG.mailer,
    rateLimits: TEST_EDGE_CONFIG.rateLimits,
    trustProxy: TEST_EDGE_CONFIG.trustProxy,
    signInCookie: TEST_EDGE_CONFIG.signInCookie,
  };
  const prisma = new PrismaService(config);
  await prisma.onModuleInit();
  // As `npm run dev` starts: the seed's member exists before anything is written. The tests of the seed
  // itself start without it.
  if (seeded) {
    await seedDeveloper(prisma);
  }
  const mapper = new DomainEventMapper(new JsonUtils());
  const outbox = new PrismaDomainEventRepository(prisma, mapper, new PeriodSqlUtils());
  const events = new HeldDomainEvents(
    outbox,
    new EventEmitter2(),
    new DomainEventsUtils(),
    new ErrorUtils(),
  );
  const transactions = new PrismaTransactions(
    prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  return {
    prisma,
    config,
    outbox,
    transactions,
    writer: new PrismaDomainEventWriter(transactions, mapper, events),
    close: async () => {
      await prisma.$disconnect();
      await onServer(server, `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      rmSync(dir, { recursive: true, force: true });
    },
  };
};

// The member of the development seed (`developer`), as the owner of what a test writes.
export const developer: OwnerRef = {
  tenantId: DEVELOPMENT_SEED.organizationId,
  memberId: DEVELOPMENT_SEED.memberId,
};

// The seed's member as a request signed in as them carries them (the member guard): an organization
// admin, and admin of the seed's Development team.
export const developerMember: CurrentMember = {
  tenantId: developer.tenantId,
  memberId: developer.memberId,
  userId: DEVELOPMENT_SEED.userId,
  tenantKind: 'organization',
  organizationRole: 'admin',
  teams: [{ teamId: DEVELOPMENT_SEED.teamId, role: 'admin' }],
};

// Another member as a request signed in as them carries them, in no team: they read the work, and may
// reassign none of it.
export const signedInAs = (owner: OwnerRef): CurrentMember => ({
  tenantId: owner.tenantId,
  memberId: owner.memberId,
  tenantKind: 'organization',
  userId: `user-of-${owner.memberId}`,
  organizationRole: 'member',
  teams: [],
});

// The seed's member's columns on a table whose owner is owner_id (tickets, plans, Builder tickets).
export const developerOwns = {
  tenantId: DEVELOPMENT_SEED.organizationId,
  ownerId: DEVELOPMENT_SEED.memberId,
};

// A repository of the seed's member's folder, on the code host, which the tickets, the builds and the
// Builder tickets belong to.
export const createProject = (prisma: PrismaService, name = 'checkout') =>
  prisma.project.create({
    data: {
      tenantId: DEVELOPMENT_SEED.organizationId,
      memberId: DEVELOPMENT_SEED.memberId,
      name,
      path: `/repos/${name}`,
      remoteUrl: `git@bitbucket.org:acme/${name}.git`,
      codeHost: 'bitbucket',
      codeHostRepo: `acme/${name}`,
    },
    select: { id: true },
  });

export interface TestTenancy {
  seed: DevelopmentSeedService;
  users: UsersService;
  members: MembersService;
  teams: TeamsService;
  organizations: OrganizationsService;
  tenants: TenantsService;
  people: PeopleService;
}

// The services of the Tenancy context over the real repositories, as TenancyModule wires them, on the
// transactions a test's other services join.
export const tenancyOver = (
  prisma: PrismaService,
  transactions = new PrismaTransactions(
    prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  ),
): TestTenancy => {
  const errors = new PrismaErrorsUtils();
  const users = usersOver(prisma, transactions);
  const members = new MembersService(
    new PrismaMemberRepository(prisma, new MemberMapper(), transactions, errors),
    new PrismaTeamMemberships(prisma, new TeamMapper()),
    new MemberMapper(),
    new MemberRolesUtils(),
  );
  const teams = new TeamsService(
    new PrismaTeamRepository(prisma, new TeamMapper(), transactions, errors),
    members,
    new TeamRulesUtils(new MemberRolesUtils()),
  );
  const tenants = new TenantsService(
    new PrismaTenantRepository(prisma, transactions, new TenantMapper()),
    members,
    tenantSettingsOver(prisma, transactions),
  );
  const organizations = new OrganizationsService(
    new PrismaOrganizationRepository(prisma, transactions, new OrganizationMapper()),
    tenants,
  );
  const people = new PeopleService(
    users,
    entitlementsOver(prisma, transactions),
    tenants,
    transactions,
  );
  const seed = new DevelopmentSeedService(
    organizations,
    tenantSettingsOver(prisma, transactions),
    teams,
    users,
    members,
    people,
    {
      environment: 'development',
      devUserEmail: 'developer@localhost',
      devPassword: TEST_DEV_PASSWORD,
    } as AppConfig,
  );
  return { seed, users, members, teams, organizations, tenants, people };
};

// The organizations' settings over the real repository (D119), on the transactions given.
export const tenantSettingsOver = (
  prisma: PrismaService,
  transactions: PrismaTransactions,
): TenantSettingsService =>
  new TenantSettingsService(
    new PrismaTenantSettingsRepository(prisma, transactions, new TenantSettingsMapper()),
  );

// The built-in blocks of the Prompt Studio over the real repository, as CustomPromptsModule
// wires them, on the transactions given.
export const builtinPromptBlocksOver = (
  prisma: PrismaService,
  transactions: PrismaTransactions,
): BuiltinPromptBlocksService =>
  new BuiltinPromptBlocksService(
    new PrismaBuiltinPromptBlockRepository(
      prisma,
      new PromptBlockMapper(),
      new PrismaErrorsUtils(),
      transactions,
    ),
    new PromptBlockMapper(),
    new PromptBlockRulesUtils(new CustomPromptRulesUtils(new PromptRendererUtils())),
    transactions,
  );

// The users over the real repository, as UsersModule wires them, on the transactions given.
// The entitlements over the real repository (D185), joining the transactions given.
export const entitlementsOver = (
  prisma: PrismaService,
  transactions = new PrismaTransactions(
    prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  ),
): EntitlementsService =>
  new EntitlementsService(
    new PrismaUserEntitlementRepository(prisma, transactions, new UserEntitlementMapper()),
  );

export const usersOver = (
  prisma: PrismaService,
  transactions = new PrismaTransactions(
    prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  ),
): UsersService =>
  new UsersService(
    new PrismaUserRepository(prisma, transactions, new UserMapper(), new PrismaErrorsUtils()),
    new UserMapper(),
    new PasswordUtils(new ConcurrencyGate(1)),
  );

// What a request presents to the identity (D115, D175): a browser's Cookie header, or Tillerly
// Desktop's bearer.
export const cookieRequest = (cookie: string | undefined): IdentityRequest => ({
  authorization: undefined,
  cookie,
});

export const bearerRequest = (token: string): IdentityRequest => ({
  authorization: `Bearer ${token}`,
  cookie: undefined,
});

// The sign-ins over the real repository, as SignInsModule wires them (D115), with the limits of the
// rejected passwords given (D97) and the configuration's cookie.
export const signInsOver = (
  db: TestDatabase,
  failures = new AuthFailuresService(db.config, new FailureWindowUtils()),
): SignInsService =>
  new SignInsService(
    new PrismaSignInRepository(db.prisma, db.transactions, new SignInMapper()),
    usersOver(db.prisma, db.transactions),
    failures,
    new ClientAddressUtils(),
    testSecretTokens(),
    new SignInCredentialUtils(
      new BearerUtils(),
      new SignInCookieUtils(new OptionalUtils()),
      new OptionalUtils(),
    ),
    new SignInUseUtils(new OptionalUtils()),
    db.transactions,
    db.config,
  );

// The password links over the real repository, as PasswordLinksModule wires them, on the
// file's members and sign-ins.
export const passwordLinksOver = (
  db: TestDatabase,
  members: MembersService,
  signIns = signInsOver(db),
): PasswordLinksService =>
  new PasswordLinksService(
    new PrismaPasswordLinkRepository(db.prisma, db.transactions, new PasswordLinkMapper()),
    new PasswordLinkRulesUtils(),
    members,
    usersOver(db.prisma, db.transactions),
    signIns,
    testSecretTokens(),
    db.transactions,
    db.config,
  );

// A member as a request signed in as them carries them (the member guard): by their user.
export const currentMember = async (
  prisma: PrismaService,
  memberId: string,
): Promise<CurrentMember> => {
  const { userId } = await prisma.member.findUniqueOrThrow({
    where: { id: memberId },
    select: { userId: true },
  });
  const member = await tenancyOver(prisma).members.currentOfUser(userId);
  return member ?? Promise.reject(new Error(`No member ${memberId}`));
};

// The member of the development seed (D33): an organization, a team, and the member every
// development request is signed in as.
export const seedDeveloper = async (prisma: PrismaService): Promise<string> => {
  await tenancyOver(prisma).seed.ensure('developer@localhost', TEST_DEV_PASSWORD);
  return DEVELOPMENT_SEED.memberId;
};

// A person of no organization, as one who signed in before joining is: their user's id.
export const addUser = async (prisma: PrismaService, email: string): Promise<string> => {
  const user = await createPerson(prisma, { email, name: email });
  return user.id;
};

// Another member of the development organization, as an invitation will add one.
export const addMember = async (prisma: PrismaService, name: string): Promise<string> => {
  const user = await createPerson(prisma, {
    subject: `dev:${name}`,
    email: `${name}@example.com`,
    name,
  });
  const member = await prisma.member.create({
    data: {
      tenantId: DEVELOPMENT_SEED.organizationId,
      tenantKind: 'organization',
      userId: user.id,
      role: 'member',
    },
    select: { id: true },
  });
  return member.id;
};

export interface TestRunners {
  runners: RunnersService;
  presence: RunnerPresenceService;
  streams: RunnerStreamsService;
  // A Runner made to arrive on its stream or leave, and what the Runners were asked (D194).
  link: RunnerLinkFixture;
  owners: RunnerOwnersService;
}

// The people's Runners over the real repository, as RunnersModule wires them (D175): their streams
// and the presence read from them (D194), their rows, and whose a member's work's Runner is.
export const runnersOver = (
  db: TestDatabase,
  protocol: RunnerProtocolUtils = new RunnerProtocolUtils(),
): TestRunners => {
  const transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  const repository = new PrismaRunnerRepository(
    db.prisma,
    new RunnerMapper(),
    transactions,
    new PrismaErrorsUtils(),
  );
  const members = tenancyOver(db.prisma, transactions).members;
  const settingMapper = new SettingMapper();
  const owners = new RunnerOwnersService(members, new OptionalUtils());
  const link = runnerLinkOver(repository, owners);
  const runners = new RunnersService(
    repository,
    new RunnerMapper(),
    link.presence,
    owners,
    new RunnerSecretsUtils(testSecretTokens()),
    new RunnerWaitUtils(),
    protocol,
    members,
    usersOver(db.prisma, transactions),
    new SettingsService(
      new PrismaMemberSettingRepository(db.prisma, settingMapper, transactions),
      settingMapper,
      new WorkspaceRulesUtils(),
      members,
    ),
    transactions,
    db.config,
  );
  return { runners, presence: link.presence, streams: link.streams, link, owners };
};

// The Runner of a member's person (D175), paired as a pairing leaves it, written directly: its id, for
// the routes of the Runner a test calls as it.
export const pairedRunner = async (
  prisma: PrismaService,
  owner: OwnerRef,
  lastSeenAt: Date | null = null,
): Promise<PairedRunnerRef> => {
  const name = `machine-of-${owner.memberId}`;
  const { userId } = await prisma.member.findUniqueOrThrow({
    where: { id: owner.memberId },
    select: { userId: true },
  });
  const { id } = await prisma.runner.create({
    data: {
      userId,
      name,
      tokenHash: `hash-of-${owner.memberId}-${Date.now()}-${Math.random()}`,
      pairedAt: new Date(),
      lastSeenAt,
    },
    select: { id: true },
  });
  return { runnerId: id, userId, name };
};
