import { CommandSecretsService } from '@runner/src/sessions/command-secrets.service';
import { MachineConfirmationsService } from '@runner/src/confirmations/machine-confirmations.service';
import { ConfirmationLinesUtils } from '@runner/src/confirmations/utils/confirmation-lines.utils';
import { MachineKeyService } from '@runner/src/confirmations/machine-key.service';
import { PermissionRequestsService } from '@runner/src/permissions/permission-requests.service';
import { OutsideCommandsUtils } from '@runner/src/permissions/utils/outside-commands.utils';
import { PermissionAsksUtils } from '@runner/src/permissions/utils/permission-asks.utils';
import { RedactionUtils } from '@runner/src/sessions/utils/redaction.utils';
import 'reflect-metadata';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { APP_FILTER, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
  type MockInstance,
} from 'vitest';
import { DomainExceptionFilter } from '../../src/common/filters/domain-exception.filter';
import { setUpEdge } from '../../src/common/edge';
import { AuthFailuresService } from '../../src/rate-limit/auth-failures.service';
import { ClientAddressUtils } from '../../src/rate-limit/utils/client-address.utils';
import { authFailures } from '../rate-limit/rate-limit-fixtures';
import { TEST_EDGE_CONFIG } from '../common/test-config';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ErrorUtils as RunnerErrorUtils } from '@runner/src/common/utils/error.utils';
import { JsonFileService } from '@runner/src/common/json-file.service';
import { RUNNER_UPDATE } from '@tillerly/runner/protocol/runners/runners.constants';
import { JOB_ACCEPT_TIMEOUT_MS } from '../../src/runs/remote-runner/remote-runner.constants';
import { RunnerProtocolUtils } from '../../src/runners/utils/runner-protocol.utils';
import { RunnerExitService } from '@runner/src/common/runner-exit.service';
import { FileFailureUtils } from '@runner/src/common/utils/file-failure.utils';
import { ProcessUtils } from '@runner/src/common/utils/process.utils';
import type { RunnerConfig } from '@runner/src/config/config.interface';
import { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import { HarnessesService } from '../../src/harnesses/harnesses.service';
import type { HarnessReportsInput } from '../../src/harnesses/harnesses.interface';
import type { HarnessUsageReport } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { HarnessAdapters } from '@runner/src/harnesses/harness-adapters';
import { FolderCheckout } from '@runner/src/projects/folder-checkout/folder-checkout.adapter';
import { CheckoutLayoutUtils } from '@runner/src/projects/utils/checkout-layout.utils';
import { CheckoutPlaceholdersUtils } from '@runner/src/projects/utils/checkout-placeholders.utils';
import { CloneFinderUtils } from '@runner/src/projects/utils/clone-finder.utils';
import { GitRemoteUtils } from '@runner/src/projects/utils/git-remote.utils';
import { CloneRemotesUtils } from '@runner/src/projects/utils/clone-remotes.utils';
import { MachineSettingsService } from '@runner/src/machine-settings/machine-settings.service';
import { MachineSettingsUtils } from '@runner/src/machine-settings/utils/machine-settings.utils';
import { LocalSecretsUtils } from '@runner/src/projects/utils/local-secrets.utils';
import { RepositoryScannerUtils } from '@runner/src/projects/utils/repository-scanner.utils';
import { ApiRepositoriesFolder } from '@runner/src/projects/api-repositories-folder.adapter';
import { ConfiguredHarnessBinaries } from '@runner/src/harnesses/configured-harness-binaries.adapter';
import { HttpControlPlane } from '@runner/src/control-plane/http/http-control-plane.adapter';
import { RunnerHarnessesService } from '@runner/src/harnesses/runner-harnesses.service';
import { RunnerScanService } from '@runner/src/projects/runner-scan.service';
import { CoalesceUtils } from '@runner/src/common/utils/coalesce.utils';
import { HarnessReportBoundsUtils } from '@runner/src/harnesses/utils/harness-report-bounds.utils';
import { TextUtils } from '@runner/src/common/utils/text.utils';
import { RunnerPairingService } from '@runner/src/control-plane/pairing/runner-pairing.service';
import { RunnerCredentialsUtils } from '@runner/src/control-plane/utils/runner-credentials.utils';
import { PairingBrowserUtils } from '@runner/src/control-plane/utils/pairing-browser.utils';
import { PairingStartUtils } from '@runner/src/control-plane/utils/pairing-start.utils';
import type { RunnerStartOptions } from '@runner/src/config/config.interface';
import { RunnerPairingController } from '../../src/runners/runner-pairing.controller';
import type { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import { RunnerTokenGuard } from '../../src/runners/runner-token.guard';
import type { PairedRunnerRef } from '../../src/runners/runners.interface';
import { RunnersService } from '../../src/runners/runners.service';
import type { OwnerRef, SignedInUser } from '../../src/tenancy/tenancy.interface';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { RunnerScanBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { JobTenantUtils } from '@runner/src/connection/utils/job-tenant.utils';
import { ProjectScansService } from '../../src/projects/project-scans.service';
import type { ProjectsService } from '../../src/projects/projects.service';
import { RunnerConnectionService } from '@runner/src/connection/runner-connection.service';
import { HeldRunsService } from '@runner/src/connection/held-runs.service';
import { RunnerEventsService } from '@runner/src/connection/runner-events.service';
import { RunnerJournalService } from '@runner/src/control-plane/outbox/runner-journal.service';
import { RunnerOutboxService } from '@runner/src/control-plane/outbox/runner-outbox.service';
import { PauseUtils } from '@runner/src/common/utils/pause.utils';
import { ReconnectUtils } from '@runner/src/connection/utils/reconnect.utils';
import { JobReadingUtils } from '@runner/src/connection/utils/job-reading.utils';
import { FORGOTTEN_BECAUSE } from '@runner/src/connection/connection.constants';
import { SseParserUtils } from '@runner/src/control-plane/utils/sse-parser.utils';
import { LocalRunner } from '@runner/src/sessions/local-runner.service';
import { HarnessProcessService } from '@runner/src/sessions/harness-process.service';
import { RunFilesService } from '@runner/src/sessions/run-files.service';
import { JobSpecUtils } from '@runner/src/sessions/utils/job-spec.utils';
import { RemoteRunner } from '../../src/runs/remote-runner/remote-runner.adapter';
import { RunFollowersService } from '../../src/runs/remote-runner/run-followers.service';
import { RunnerConfigurationService } from '../../src/runs/remote-runner/runner-configuration.service';
import { remoteRunnerOver } from '../runs/remote-runner-fixtures';
import { RunningSessionsService } from '@runner/src/ticket-tools/running-sessions.service';
import type { TicketToolsServer } from '@runner/src/ticket-tools/ticket-tools.server';
import { NamedFilesUtils } from '@runner/src/sessions/utils/named-files.utils';
import { EgressService } from '@runner/src/egress/egress.service';
import { EgressProxyServer } from '@runner/src/egress/egress-proxy.server';
import { NetUpstream } from '@runner/src/egress/net/net-upstream.adapter';
import { DestinationsUtils } from '@runner/src/egress/utils/destinations.utils';
import { EgressRulesUtils } from '@runner/src/egress/utils/egress-rules.utils';
import { ProxyTargetUtils } from '@runner/src/egress/utils/proxy-target.utils';
import { RunSandboxUtils } from '@runner/src/sessions/utils/run-sandbox.utils';
import { RealPathUtils } from '@runner/src/projects/utils/real-path.utils';
import { ServedClonesUtils } from '@runner/src/projects/utils/served-clones.utils';
import { WorktreeFoldersUtils } from '@runner/src/projects/utils/worktree-folders.utils';
import { PathContainmentUtils } from '@runner/src/common/utils/path-containment.utils';
import { PrivateFolderUtils } from '@runner/src/common/utils/private-folder.utils';
import { WorktreeDenialsUtils } from '@runner/src/sessions/utils/worktree-denials.utils';
import { RunnerController } from '../../src/runs/remote-runner/runner.controller';
import { CloneTurnsService } from '@runner/src/projects/clone-turns.service';
import { TicketRepositoryUtils } from '@runner/src/projects/utils/ticket-repository.utils';
import { RunnerWorktreesService } from '@runner/src/worktrees/runner-worktrees.service';
import { RunnerWorktreesController } from '../../src/worktrees/runner-worktrees.controller';
import { WorktreesService } from '../../src/worktrees/worktrees.service';
import type { RunnerWorktreesBody } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import { WorktreeListingService } from '@runner/src/worktrees/worktree-listing.service';
import { TicketWorktreeStrategy } from '@runner/src/worktrees/ticket-worktree.strategy';
import { AutoResolverWorktreeStrategy } from '@runner/src/worktrees/auto-resolver-worktree.strategy';
import { WorktreeGitUtils } from '@runner/src/worktrees/utils/worktree-git.utils';
import { WorktreePlacesUtils } from '@runner/src/worktrees/utils/worktree-places.utils';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import { RUNNER_DISCONNECTED } from '../../src/runs/runs.constants';
import type { RunFollowing, RunnerArrival } from '../../src/runs/runs.interface';
import type {
  RunJob,
  RunLogLine,
  RunnerResult,
} from '@tillerly/runner/protocol/runs/runs.interface';
import { NodePathUtils } from '@runner/src/sessions/utils/node-path.utils';
import { PromptRendererUtils } from '@runner/src/sessions/utils/prompt-renderer.utils';
import { RunEnvironmentUtils } from '@runner/src/sessions/utils/run-environment.utils';
import { RunOutcomeUtils } from '@runner/src/sessions/utils/run-outcome.utils';
import type { SettingsService } from '../../src/settings/settings.service';
import {
  memberPolicyUtils,
  RUNNER_RELAY_URL,
  RUNNER_TOOLS_URL,
  SCRIPT_USAGE,
  ScriptHarnessAdapter,
} from '@runner/test/sessions/local-runner-fixtures';
import { addMember, developer, migratedDatabase, runnersOver, type TestDatabase } from './database';
import { gitUtils } from '@runner/test/common/runner-utils';
import { EnvironmentUtils } from '@runner/src/common/utils/environment.utils';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { BearerUtils as RunnerBearerUtils } from '@runner/src/common/utils/bearer.utils';
import { OptionalUtils } from '@runner/src/common/utils/optional.utils';
import { CacheHintsUtils } from '@runner/src/sessions/utils/cache-hints.utils';
import { CaselessGlobUtils } from '@runner/src/sessions/utils/caseless-glob.utils';
import { BoundedWalkUtils } from '@runner/src/sessions/utils/bounded-walk.utils';
import { WorkingFolderLinksUtils } from '@runner/src/sessions/utils/working-folder-links.utils';
import { SessionBusUtils } from '@runner/src/sessions/utils/session-bus.utils';

// The real Runner process and the API over a real HTTP port and a migrated PostgreSQL database: a
// job handed over and its lines and result back, a cancel, a stream that drops, an API or a Runner
// that restarts, the asks of a page; pairing, revocation, a Runner too old, a second machine
// paired; two members' Runners on one machine, each running its owner's jobs.

// Vitest compiles without decorator metadata: the constructors Nest builds here are told their tokens.
Reflect.defineMetadata(
  'design:paramtypes',
  [
    RemoteRunner,
    RunFollowersService,
    RunnerConfigurationService,
    ProjectScansService,
    HarnessesService,
    HarnessUsageService,
  ],
  RunnerController,
);
Reflect.defineMetadata('design:paramtypes', [RunnersService], RunnerPairingController);
Reflect.defineMetadata(
  'design:paramtypes',
  [RunnersService, BearerUtils, AuthFailuresService, ClientAddressUtils],
  RunnerTokenGuard,
);

// The rows of the members' Runners: the API's processes of a test share them, as they share a file.
let db: TestDatabase;
let bea: OwnerRef;
let beaUser: SignedInUser;
let base: string;
let config: RunnerConfig;
// The API's port of the test, which its Runners are started with.
let port: number;
// The API process of the moment, and what it saw of the Runner's runs.
let api: TestApi | null;
let runner: RunnerConnectionService | null;

interface TestApi {
  app: INestApplication;
  remote: RemoteRunner;
  runners: RunnersService;
  presence: RunnerPresenceService;
  // The pairings the Runners asked for: what each printed.
  asking: MockInstance<RunnersService['requestPairing']>;
  arrivals: RunnerArrival[];
  // The runs a hello reported, followed again as the queue follows them: their lines and outcome.
  followed: Map<string, Followed>;
  // The reports of the harnesses the Runners sent, at their hello, after it and when asked; and the
  // readings of the plan usage.
  reports: HarnessReports[];
  usages: HarnessUsageReport[];
  // The listings of the person's folder the Runners sent when asked, with the tenant that
  // asked.
  scans: { userId: string; body: RunnerScanBody }[];
  // The listings of their worktrees the Runners sent: at their hello, and when asked.
  worktrees: ({ userId: string } & RunnerWorktreesBody)[];
}

interface HarnessReports extends HarnessReportsInput {
  userId: string;
}

// The member as a person (D175): whose Runner it is, in every tenant of theirs.
const DEVELOPER_USER: SignedInUser = { userId: DEVELOPMENT_SEED.userId };

interface Followed {
  lines: RunLogLine[];
  outcome: Promise<RunnerResult>;
}

beforeAll(async () => {
  db = await migratedDatabase();
  bea = { tenantId: developer.tenantId, memberId: await addMember(db.prisma, 'link-bea') };
  beaUser = await db.prisma.member.findUniqueOrThrow({
    where: { id: bea.memberId },
    select: { userId: true },
  });
}, 60_000);

afterAll(() => db.close());

// A control plane whose oldest wire is newer than the Runner's: the refusal a Runner meets once the
// API moved on past it, which RUNNER_PROTOCOL_VERSION cannot be made to say in a test.
class WireOlderThanAccepted extends RunnerProtocolUtils {
  override isAccepted(): boolean {
    return false;
  }
}

// The data directory of a Runner process: each Runner on one machine has its own.
const runnerConfigIn = (dir: string): RunnerConfig =>
  ({
    dataDir: dir,
    runsDir: join(dir, 'runs'),
    plansDir: join(dir, 'plans'),
    tmpDir: join(dir, 'tmp'),
    machineSettingsPath: join(dir, 'runner', 'settings.json'),
    uid: userInfo().uid,
    clonesDir: join(dir, 'clones'),
    credentialsPath: join(dir, 'runner', 'credentials.json'),
    journalPath: join(dir, 'runner', 'journal.json'),
    unlistedServersPath: join(dir, 'runner', 'unlisted-servers.json'),
    controlSocketPath: join(dir, 'runner', 'control.sock'),
    confirmationsPath: join(dir, 'runner', 'confirmations.json'),
    machineKeyPath: join(dir, 'runner', 'machine.key'),
    localApiUrl: 'http://127.0.0.1:0',
    // A sandbox that reads the names: no session of these tests walks the home (NamedFilesUtils).
    platform: 'darwin',
    edition: 'development',
    serviceApiDir: null,
    version: '0.1.0',
    environment: {},
  }) satisfies RunnerConfig;

// The Runners started by a test, stopped after it.
let others: RunnerConnectionService[] = [];

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-runner-link-'));
  config = runnerConfigIn(base);
  port = await freePort();
  api = null;
  runner = null;
  others = [];
  // Every test pairs its Runners afresh.
  await db.prisma.runnerPairing.deleteMany();
  await db.prisma.runner.deleteMany();
});

afterEach(async () => {
  await Promise.all(others.map((other) => other.onModuleDestroy()));
  await runner?.onModuleDestroy();
  await api?.app.close();
  await rm(base, { recursive: true, force: true });
});

const recorder = () => {
  const lines: RunLogLine[] = [];
  const unattended: (string | null)[] = [];
  const report: RunFollowing = {
    logs: (batch) => {
      lines.push(...batch);
      return Promise.resolve();
    },
    init: () => undefined,
    unattended: (reason) => unattended.push(reason),
  };
  return { report, lines, unattended };
};

// Whether a promise has settled, without waiting for it.
const settled = async (promise: Promise<RunnerResult>): Promise<boolean> => {
  const pending = Symbol('pending');
  return (await Promise.race([promise, Promise.resolve(pending)])) !== pending;
};

// A harness that prints a line, then waits for a file before it prints another and ends.
const waitingFor = (go: string): string =>
  [
    "const fs = require('node:fs')",
    "console.log('init')",
    "console.error('before')",
    `const wait = setInterval(() => { if (fs.existsSync(${JSON.stringify(go)})) {`,
    "console.error('after'); console.log('result'); clearInterval(wait) } }, 50)",
  ].join(';');

// The API as main.ts starts it, reduced to the Runners' side: the local access policy, JSON bodies,
// the /api prefix, the exception filter, the pairing and RunnerController over a RemoteRunner, the
// Runners' rows on a migrated PostgreSQL database.
const startApi = async (protocol?: RunnerProtocolUtils): Promise<TestApi> => {
  const { runners, presence, owners } = runnersOver(db, protocol);
  const asking = vi.spyOn(runners, 'requestPairing');
  const reports: HarnessReports[] = [];
  const usages: HarnessUsageReport[] = [];
  const scans: TestApi['scans'] = [];
  const worktrees: TestApi['worktrees'] = [];
  const settings = {
    getWorkspace: () => Promise.resolve({ reposRoot: null, projectsSource: 'folder' }),
    reposRootOf: () => Promise.resolve(null),
  } as unknown as SettingsService;
  const projects = { placedPathsOf: () => Promise.resolve([]) } as unknown as ProjectsService;
  const scanReports = {
    reported: ({ userId }: PairedRunnerRef, body: RunnerScanBody) => {
      scans.push({ userId, body });
      return Promise.resolve();
    },
  } as unknown as ProjectScansService;
  const harnesses = {
    configuredBinaries: () =>
      Promise.resolve([{ key: 'script', binaryPath: null, authMode: 'account' }]),
    recordReports: (userId: string, input: HarnessReportsInput) => {
      reports.push({
        userId,
        reports: input.reports,
        askedAt: input.askedAt,
        machine: input.machine,
      });
      return Promise.resolve();
    },
  } as unknown as HarnessesService;
  const usage = {
    record: (_userId: string, reading: HarnessUsageReport) => {
      usages.push(reading);
      return Promise.resolve();
    },
  } as unknown as HarnessUsageService;
  const { remote, followers, configuration } = remoteRunnerOver({
    settings,
    projects,
    scans: scanReports,
    harnesses,
    usage,
    runners,
    presence,
    owners,
  });
  const arrivals: RunnerArrival[] = [];
  const followed = new Map<string, Followed>();
  remote.onConnect((arrival) => {
    arrivals.push(arrival);
    for (const { runId } of arrival.runs) {
      const { report, lines } = recorder();
      followed.set(runId, {
        lines,
        outcome: remote.resume(arrival.owners[0] ?? developer, runId, report),
      });
    }
    return Promise.resolve();
  });

  @Module({
    controllers: [RunnerController, RunnerPairingController, RunnerWorktreesController],
    providers: [
      { provide: RemoteRunner, useValue: remote },
      { provide: RunFollowersService, useValue: followers },
      { provide: RunnerConfigurationService, useValue: configuration },
      { provide: ProjectScansService, useValue: scanReports },
      { provide: HarnessesService, useValue: harnesses },
      { provide: HarnessUsageService, useValue: usage },
      {
        provide: WorktreesService,
        useValue: {
          reported: ({ userId }: PairedRunnerRef, body: RunnerWorktreesBody) => {
            worktrees.push({
              userId,
              askedAt: body.askedAt,
              tenantId: body.tenantId,
              worktrees: body.worktrees,
              failure: body.failure,
              removal: body.removal,
            });
            return Promise.resolve();
          },
        },
      },
      { provide: RunnersService, useValue: runners },
      BearerUtils,
      { provide: AuthFailuresService, useValue: authFailures() },
      ClientAddressUtils,
      RunnerTokenGuard,
      { provide: APP_FILTER, useValue: new DomainExceptionFilter(new ErrorUtils()) },
    ],
  })
  class RunnerSideModule {}

  const app = await NestFactory.create<NestExpressApplication>(RunnerSideModule, {
    bodyParser: false,
    forceCloseConnections: true,
    logger: false,
  });
  setUpEdge(app, { ...TEST_EDGE_CONFIG, port });
  await app.listen(port, '127.0.0.1');
  return {
    app,
    remote,
    runners,
    presence,
    asking,
    arrivals,
    followed,
    reports,
    usages,
    scans,
    worktrees,
  };
};

const MACHINE = 'dora-laptop';

// The code the Runner of that name printed last, once it asked to be paired.
const codeAskedBy = async (name: string): Promise<string> => {
  const { asking } = api as TestApi;
  const askedBy = (): number => asking.mock.calls.findLastIndex(([body]) => body.name === name);
  await eventually(() => askedBy() >= 0);
  const answer = await asking.mock.results[askedBy()]?.value;
  return (answer as { code: string }).code;
};

// Settings › Runner: the person approves the code their Runner printed — replacing the one of their
// other machine —, which then connects.
const approve = async (user: SignedInUser = DEVELOPER_USER, name = MACHINE): Promise<void> => {
  await (api as TestApi).runners.pair(user, { code: await codeAskedBy(name), replace: true });
};

// The token the pairing gave the Runner of a data directory, as it keeps it.
const tokenIn = (runnerConfig: RunnerConfig = config): string =>
  (JSON.parse(readFileSync(runnerConfig.credentialsPath, 'utf8')) as { token: string }).token;

// A free port on 127.0.0.1, as TILLERLY_PORT names one.
const freePort = async (): Promise<number> => {
  const { createServer } = await import('node:net');
  return new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
};

// The Runner process, as RunnerModule builds it, over a harness that is a Node script, started with
// the API's URL and its machine's name; it asks to be paired every 50 ms rather than every 3 s. Given
// the end of its process to ask, it is started as its service starts it (--service, D78).
const startRunner = (
  script: string,
  runnerConfig: RunnerConfig = config,
  name = MACHINE,
  exit: RunnerExitService | null = null,
): RunnerConnectionService => {
  const credentials = new RunnerCredentialsUtils(runnerConfig, new JsonFileService());
  const client = new HttpControlPlane(credentials, new RunnerBearerUtils(), new SseParserUtils());
  const adapter = new ScriptHarnessAdapter(script);
  const registry = new HarnessAdapters([adapter]);
  const processes = new ProcessUtils(new PauseUtils());
  const git = gitUtils(processes);
  const remotes = new GitRemoteUtils();
  const sessions = new RunningSessionsService();
  const servedClones = new ServedClonesUtils(
    runnerConfig,
    new RepositoryScannerUtils(git, new RealPathUtils(new FileFailureUtils()), new OptionalUtils()),
    new WorktreeFoldersUtils(),
    new RealPathUtils(new FileFailureUtils()),
    new OptionalUtils(),
    new FileFailureUtils(),
  );
  const outbox = new RunnerOutboxService(client, new PauseUtils(), new TextUtils());
  // Its sessions' Permission requests (D154), through the same outbox: none of these jobs asks one.
  const permissions = new PermissionRequestsService(
    outbox,
    new PermissionAsksUtils(new OutsideCommandsUtils(), new TextUtils()),
    new OptionalUtils(),
  );
  // The machine's settings, none written: each harness found by its adapter (D176).
  const machineSettings = new MachineSettingsService(
    runnerConfig,
    new JsonFileService(),
    new MachineSettingsUtils(),
  );
  const binaries = new ConfiguredHarnessBinaries(machineSettings, registry);
  const local = new LocalRunner(
    runnerConfig,
    registry,
    binaries,
    new FolderCheckout(
      new ApiRepositoriesFolder(client),
      new RepositoryScannerUtils(
        git,
        new RealPathUtils(new FileFailureUtils()),
        new OptionalUtils(),
      ),
      new CloneFinderUtils(remotes),
      new CheckoutLayoutUtils(
        runnerConfig,
        new CheckoutPlaceholdersUtils(),
        new WorktreeFoldersUtils(),
        new PathContainmentUtils(),
      ),
      new LocalSecretsUtils(git),
    ),
    new RunSandboxUtils(new PathContainmentUtils(), new CaselessGlobUtils()),
    new WorktreeDenialsUtils(
      new ApiRepositoriesFolder(client),
      servedClones,
      new RealPathUtils(new FileFailureUtils()),
      new FileFailureUtils(),
    ),
    new JobSpecUtils(new PromptRendererUtils(), new RunnerBearerUtils()),
    new HarnessProcessService(
      processes,
      new RunEnvironmentUtils(new NodePathUtils(), new EnvironmentUtils()),
      new RunOutcomeUtils(),
      new RedactionUtils(),
      new CacheHintsUtils(),
    ),
    new RunFilesService(runnerConfig, new PathContainmentUtils(), new PrivateFolderUtils()),
    processes,
    sessions,
    { toolsUrl: () => RUNNER_TOOLS_URL, relayUrl: () => RUNNER_RELAY_URL } as TicketToolsServer,
    new NamedFilesUtils(new BoundedWalkUtils(new OptionalUtils())),
    new OptionalUtils(),
    new EgressService(
      runnerConfig,
      new EgressProxyServer(
        new ProxyTargetUtils(),
        new EgressRulesUtils(),
        new DestinationsUtils(),
        new NetUpstream(),
        new RunnerErrorUtils(),
      ),
      new DestinationsUtils(),
      new RunnerErrorUtils(),
    ),
    memberPolicyUtils(),
    new CommandSecretsService(
      processes,
      new RunEnvironmentUtils(new NodePathUtils(), new EnvironmentUtils()),
      memberPolicyUtils(),
    ),
    // No job of these tests runs a command outside the sandbox: nothing to confirm (D160).
    new MachineConfirmationsService(
      runnerConfig,
      new JsonFileService(),
      credentials,
      new ConfirmationLinesUtils(),
      new OptionalUtils(),
      new MachineKeyService(runnerConfig, new ConfirmationLinesUtils()),
    ),
    new RunOutcomeUtils(),
    permissions,
    new CloneRemotesUtils(git, remotes),
    machineSettings,
    new WorkingFolderLinksUtils(
      new BoundedWalkUtils(new OptionalUtils()),
      new PathContainmentUtils(),
      new FileFailureUtils(),
    ),
    new SessionBusUtils(),
  );
  const harnesses = new RunnerHarnessesService(
    client,
    registry,
    binaries,
    new RunnerErrorUtils(),
    new HarnessReportBoundsUtils(new TextUtils()),
    new CoalesceUtils(),
    runnerConfig,
  );
  const scans = new RunnerScanService(
    client,
    new RepositoryScannerUtils(git, new RealPathUtils(new FileFailureUtils()), new OptionalUtils()),
    new RunnerErrorUtils(),
    new TextUtils(),
    new CoalesceUtils(),
  );
  const worktreeGit = new WorktreeGitUtils(git);
  const places = new WorktreePlacesUtils(new RealPathUtils(new FileFailureUtils()));
  const worktrees = new RunnerWorktreesService(
    client,
    new WorktreeListingService(
      servedClones,
      new CloneTurnsService(),
      new RealPathUtils(new FileFailureUtils()),
      new TicketWorktreeStrategy(
        new WorktreeFoldersUtils(),
        new RealPathUtils(new FileFailureUtils()),
        new TicketRepositoryUtils(git, new RealPathUtils(new FileFailureUtils())),
        worktreeGit,
        places,
      ),
      new AutoResolverWorktreeStrategy(
        new WorktreeFoldersUtils(),
        new RealPathUtils(new FileFailureUtils()),
        new RepositoryScannerUtils(
          git,
          new RealPathUtils(new FileFailureUtils()),
          new OptionalUtils(),
        ),
        worktreeGit,
        places,
      ),
    ),
    sessions,
    new RunnerErrorUtils(),
    new TextUtils(),
    new CoalesceUtils(),
  );
  const held = new HeldRunsService(
    local,
    outbox,
    new RunnerJournalService(new JsonFileService(), new RunnerErrorUtils(), runnerConfig),
    worktrees,
    new RunnerErrorUtils(),
    new JobTenantUtils(),
  );
  const ending = exit ?? new RunnerExitService();
  const connection = new RunnerConnectionService(
    client,
    credentials,
    held,
    new RunnerEventsService(
      held,
      local,
      harnesses,
      scans,
      worktrees,
      new JobReadingUtils(),
      permissions,
    ),
    outbox,
    harnesses,
    scans,
    worktrees,
    new ReconnectUtils(),
    new PauseUtils(),
    new RunnerErrorUtils(),
    pairingServiceOf(client, credentials, ending, {
      url: `http://127.0.0.1:${port}`,
      urlGiven: false,
      name,
      browser: false,
      mode: exit ? 'service' : 'terminal',
    }),
    ending,
    runnerConfig,
  );
  connection.onApplicationBootstrap();
  return connection;
};

// A pause of the Runner's that waits 50 ms whatever it is asked, every method of PauseUtils kept.
class QuickPause extends PauseUtils {
  override for(): Promise<void> {
    return super.for(50);
  }
}
const quickPause = new QuickPause();

// The Runner's pairing as its module builds it, never opening a browser under the tests.
const pairingServiceOf = (
  client: HttpControlPlane,
  credentials: RunnerCredentialsUtils,
  exit: RunnerExitService,
  options: RunnerStartOptions,
) =>
  new RunnerPairingService(
    client,
    credentials,
    quickPause,
    new RunnerErrorUtils(),
    new PairingBrowserUtils(new ProcessUtils(new PauseUtils()), new EnvironmentUtils(), options),
    new PairingStartUtils(),
    exit,
    options,
  );

// A publisher's job: the plan's folder, no repository to find.
const jobOf = (runId: string): RunJob => ({
  runId,
  harnessKey: 'script',
  model: 'sonnet',
  timeoutMs: 60_000,
  prompt: 'Publish the plan',
  policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
  resumeSessionId: null,
  workspace: { kind: 'plan', source: 'folder', planId: 'plan-1', repositories: [] },
  unreachableHosts: ['bitbucket.org', '*.bitbucket.org'],
  memberPolicy: { commands: [], destinations: [], secrets: [] },
  secrets: {
    harnessApiKey: null,
    mcpServers: {},
    runToken: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O',
  },
  logSeq: 1,
  tenant: { id: developer.tenantId, name: 'Acme' },
});

const eventually = async (check: () => boolean, ms = 10_000): Promise<void> => {
  const deadline = Date.now() + ms;
  while (!check() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  expect(check()).toBe(true);
};

// The member's Runner arriving: the person, every membership of theirs, the runs it holds.
const arrivalOf = (runs: RunnerArrival['runs']) => ({
  userId: DEVELOPER_USER.userId,
  owners: expect.arrayContaining([developer]) as OwnerRef[],
  runs,
});

// A person's Runner connected, its hello handled: their jobs can be handed over.
const ready =
  (of: TestApi, user: SignedInUser = DEVELOPER_USER) =>
  () =>
    of.presence.isConnected(user.userId);

// A report of the Runner's, as far as when it was asked for: a harness's report or its usage.
interface AskedReport {
  askedAt: Date | null;
}

describe('The Runner process and the API, over a real HTTP port', () => {
  test('Given a request to the stream without a token, or with one no Runner was given, when it arrives, then it is refused', async () => {
    api = await startApi();

    const attempts: Record<string, string>[] = [{}, { Authorization: 'Bearer not-the-token' }];
    const answers = await Promise.all(
      attempts.map((headers) => fetch(`http://127.0.0.1:${port}/api/runner/events`, { headers })),
    );

    expect(answers.map((answer) => answer.status)).toEqual([401, 401]);
    expect(await answers[0]?.json()).toEqual({
      code: 'RUNNER_TOKEN_REQUIRED',
      message: 'Only a Runner can call /api/runner and /mcp, with its token.',
    });
    expect(((await answers[1]?.json()) as { code: string }).code).toBe('RUNNER_NOT_PAIRED');
  });

  test('Given a connected Runner, when a job is handed over, then the harness runs on the Runner and its lines and result come back', async () => {
    // given
    api = await startApi();
    runner = startRunner("console.log('init'); console.error('a warning'); console.log('result')");
    await approve();
    await eventually(ready(api));

    // when
    const { report, lines } = recorder();
    const result = await api.remote.run(developer, jobOf('run-1'), report);

    // then
    expect(result).toEqual({
      result: expect.objectContaining({ type: 'result', summary: 'done' }),
      failure: null,
      // Across the wire too (D159): none for a session that did not fail.
      failureKind: null,
      sessionId: 'session-1',
      // Its sandbox's report, across the wire (D133): a session that runs no command has none.
      sandbox: { mode: 'none', destinations: [], otherDestinations: 0 },
    });
    expect(lines).toEqual([{ seq: 2, kind: 'stderr', message: 'a warning' }]);
    expect(api.arrivals).toEqual([arrivalOf([])]);
  });

  test('Given a connected Runner, when a job it cannot read is handed over — a git command it takes for no word of git —, then its run ends at once JOB_NOT_STARTED, naming the path and how to update, and no harness runs (D137)', async () => {
    // given
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));
    const unreadable: RunJob = {
      runId: 'run-unread',
      harnessKey: 'script',
      model: 'sonnet',
      timeoutMs: 60_000,
      prompt: 'Publish the plan',
      policy: {
        files: 'read',
        shell: 'none',
        git: { access: 'history', commands: ['log --output=/tmp/x'] },
        mcp: [],
      },
      resumeSessionId: null,
      workspace: { kind: 'plan', source: 'folder', planId: 'plan-1', repositories: [] },
      unreachableHosts: [],
      memberPolicy: { commands: [], destinations: [], secrets: [] },
      secrets: {
        harnessApiKey: null,
        mcpServers: {},
        runToken: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O',
      },
      logSeq: 1,
      tenant: null,
    };
    const startedAt = Date.now();

    // when
    const { report, lines } = recorder();
    const outcome = api.remote.run(developer, unreadable, report);

    // then
    await expect(outcome).rejects.toMatchObject({ code: 'JOB_NOT_STARTED' });
    await expect(outcome).rejects.toThrow('policy.git.commands.0');
    await expect(outcome).rejects.toThrow(RUNNER_UPDATE);
    expect(Date.now() - startedAt).toBeLessThan(JOB_ACCEPT_TIMEOUT_MS);
    expect(lines).toEqual([]);
  });

  test("Given a member's Runner connected, when a second process with the same token opens the stream, then it is refused", async () => {
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));

    const second = await fetch(`http://127.0.0.1:${port}/api/runner/events`, {
      headers: { Authorization: `Bearer ${tokenIn()}` },
    });

    expect(second.status).toBe(409);
    expect(((await second.json()) as { code: string }).code).toBe('RUNNER_ALREADY_CONNECTED');
  });

  test("Given a connected Runner, when it says hello, after it, and when the dashboard asks it to check and to read the usage, then its reports reach the API with its machine's name — the asked ones through POST /api/runner/harnesses and /usage, each with the API's time of its ask", async () => {
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));

    const hello = api.reports[0];
    // What the member changed while the Runner was away is checked right after its hello.
    await eventually(() => (api as TestApi).reports.length >= 2);
    const afterHello = api.reports[1];
    const checkAsked = await api.presence.ask(developer, 'check');
    const usageAsked = await api.presence.ask(developer, 'usage');
    const answering = (askedAt: Date) => (answer: AskedReport) =>
      answer.askedAt?.getTime() === askedAt.getTime();
    await eventually(() => (api as TestApi).reports.some(answering(checkAsked)));
    await eventually(() => (api as TestApi).usages.some(answering(usageAsked)));

    const reported = {
      userId: DEVELOPER_USER.userId,
      machine: MACHINE,
      reports: [
        expect.objectContaining({
          key: 'script',
          binaryPath: process.execPath,
          ok: true,
          servers: [{ name: 'script server', status: 'connected' }],
        }),
      ],
    };
    expect(hello).toEqual({ ...reported, askedAt: null });
    expect(afterHello).toEqual({ ...reported, askedAt: null });
    expect(api.reports.find(answering(checkAsked))).toEqual({ ...reported, askedAt: checkAsked });
    expect(api.usages.find(answering(usageAsked))).toEqual({
      key: 'script',
      askedAt: usageAsked,
      reading: { outcome: 'ok', windows: SCRIPT_USAGE.windows, details: null },
    });
  });

  test("Given a connected Runner, when the dashboard asks it to list its member's folder, then the ask crosses the stream and its listing comes back through POST /api/runner/scan with the API's time of the ask — here, that its member set no folder", async () => {
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));

    const askedAt = await api.presence.ask(developer, 'scan');
    await eventually(() => (api as TestApi).scans.length > 0);
    // One ask, one listing: nothing more comes.
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(api.scans).toEqual([
      {
        userId: DEVELOPER_USER.userId,
        body: {
          askedAt,
          tenantId: developer.tenantId,
          scan: { outcome: 'failed', message: 'Set the folder of your repositories first' },
        },
      },
    ]);
  });

  test('Given a Runner that said hello, then it lists its worktrees and sends them, answering no ask — none on this machine', async () => {
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));

    await eventually(() => (api as TestApi).worktrees.length > 0);

    expect(api.worktrees[0]).toMatchObject({
      askedAt: null,
      worktrees: [],
      failure: null,
      removal: null,
    });
  });

  test('Given a deletion of a worktree the Runner did not list, when it crosses the stream, then the Runner deletes nothing and answers that deletion with why — its own ask, not a listing asked', async () => {
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));
    await eventually(() => (api as TestApi).worktrees.length > 0);

    const askedAt = await api.presence.askToRemove(developer, '0123456789abcdef');
    await eventually(() => (api as TestApi).worktrees.some((report) => report.removal !== null));

    expect(api.worktrees.find((report) => report.removal !== null)).toMatchObject({
      askedAt: null,
      worktrees: [],
      failure: null,
      removal: {
        worktree: '0123456789abcdef',
        askedAt,
        failure: 'This worktree is no longer on this machine',
      },
    });
  });

  test('Given a running harness, when the dashboard cancels it, then the cancel crosses the stream and the Runner stops it', async () => {
    api = await startApi();
    runner = startRunner("console.log('init'); setTimeout(() => undefined, 60_000)");
    await approve();
    await eventually(ready(api));

    const outcome = api.remote.run(developer, jobOf('run-2'), recorder().report);
    await eventually(() => (runner?.heldRuns().length ?? 0) === 1);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await api.remote.cancel(developer, 'run-2');

    expect(await outcome).toMatchObject({ failure: RUN_ENDINGS.cancelled });
  });

  test('Given a session running on the Runner, when its stream drops while both processes live, then the harness goes on, the Runner connects again, and the same follower gets the lines printed meanwhile and the result', async () => {
    // given
    const go = join(base, 'go');
    api = await startApi();
    runner = startRunner(waitingFor(go));
    await approve();
    await eventually(ready(api));
    const followed = recorder();
    const outcome = api.remote.run(developer, jobOf('run-4'), followed.report);
    await eventually(() => followed.lines.length === 1);

    // when: the stream's socket is closed under both processes, and the harness ends meanwhile
    (api.app.getHttpServer() as { closeAllConnections: () => void }).closeAllConnections();
    await eventually(() => followed.unattended.length === 1);
    writeFileSync(go, '');
    const result = await outcome;

    // then
    expect(followed.unattended).toEqual([RUNNER_DISCONNECTED, null]);
    expect(api.arrivals).toEqual([arrivalOf([]), arrivalOf([])]);
    expect(followed.lines).toEqual([
      { seq: 2, kind: 'stderr', message: 'before' },
      { seq: 3, kind: 'stderr', message: 'after' },
    ]);
    expect(result).toMatchObject({ failure: null, sessionId: 'session-1' });
    await eventually(() => runner?.heldRuns().length === 0);
  }, 20_000);

  test('Given a session running on the Runner, when the API restarts, then the harness goes on, the new API is told the run and its token, and gets the lines printed meanwhile and the result', async () => {
    // given: a harness that prints a line, then waits for a file before it ends
    const go = join(base, 'go');
    api = await startApi();
    runner = startRunner(waitingFor(go));
    await approve();
    await eventually(ready(api));
    const first = recorder();
    const interrupted = api.remote.run(developer, jobOf('run-3'), first.report);
    await eventually(() => first.lines.length === 1);

    // when: the API stops, the harness prints and ends meanwhile, and a new API starts
    await api.app.close();
    const stoppedAtOnce = await settled(interrupted);
    writeFileSync(go, '');
    await eventually(() => existsSync(go));
    await new Promise((resolve) => setTimeout(resolve, 500));
    api = await startApi();
    await eventually(() => (api?.arrivals.length ?? 0) === 1);
    const later = api.followed.get('run-3');
    const result = await later?.outcome;

    // then
    expect(stoppedAtOnce).toBe(false);
    expect(api.arrivals).toEqual([
      arrivalOf([{ runId: 'run-3', runToken: jobOf('run-3').secrets.runToken }]),
    ]);
    expect(later?.lines).toEqual([{ seq: 3, kind: 'stderr', message: 'after' }]);
    expect(result).toMatchObject({ failure: null, sessionId: 'session-1' });
    await eventually(() => runner?.heldRuns().length === 0);
  }, 20_000);
  test('Given a session that ended while the API was away, when the Runner restarts too before the API is back, then the new Runner process reports the run from its journal, and the new API gets its lines and its result', async () => {
    // given: a harness that prints a line, then waits for a file before it ends
    const go = join(base, 'go');
    api = await startApi();
    runner = startRunner(waitingFor(go));
    await approve();
    await eventually(ready(api));
    const first = recorder();
    void api.remote.run(developer, jobOf('run-4'), first.report).catch(() => undefined);
    await eventually(() => first.lines.length === 1);

    // when: the API stops, the harness ends meanwhile, the Runner restarts, and a new API starts
    await api.app.close();
    writeFileSync(go, '');
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await runner.onModuleDestroy();
    runner = startRunner(waitingFor(go));
    api = await startApi();
    await eventually(() => (api?.arrivals.length ?? 0) === 1);
    const later = api.followed.get('run-4');
    const result = await later?.outcome;

    // then
    expect(api.arrivals).toEqual([
      arrivalOf([{ runId: 'run-4', runToken: jobOf('run-4').secrets.runToken }]),
    ]);
    expect(later?.lines).toEqual([{ seq: 3, kind: 'stderr', message: 'after' }]);
    expect(result).toMatchObject({ failure: null, sessionId: 'session-1' });
    await eventually(() => runner?.heldRuns().length === 0);
  }, 20_000);
});

describe('Pairing a Runner, and revoking it (D54, D75)', () => {
  test('Given a Runner started with no credentials, when it asks to be paired and its member approves the code it printed, then it keeps the URL and a token, connects within seconds and takes their jobs', async () => {
    api = await startApi();
    runner = startRunner("console.log('init'); console.log('result')");
    const code = await codeAskedBy(MACHINE);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const before = api.presence.isConnected(DEVELOPER_USER.userId);

    await api.runners.pair(DEVELOPER_USER, { code, replace: false });
    await eventually(ready(api));
    // The API counts it connected once it handled the hello; the Runner says online once the hello's
    // answer came back, a moment later.
    await eventually(() => runner?.state.value === 'online');

    expect(before).toBe(false);
    expect(api.asking).toHaveBeenCalledTimes(1);
    expect(JSON.parse(readFileSync(config.credentialsPath, 'utf8'))).toEqual({
      url: `http://127.0.0.1:${port}`,
      token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    await expect(
      api.remote.run(developer, jobOf('run-1'), recorder().report),
    ).resolves.toMatchObject({ failure: null });
  });

  test('Given a Runner holding a token the API knows of no Runner — paired before TILLERLY_TOKEN_KEY (D95) —, when it connects, then it is refused RUNNER_NOT_PAIRED, forgets its credentials and asks to be paired again, instead of being refused every 3 s', async () => {
    api = await startApi();
    mkdirSync(dirname(config.credentialsPath), { recursive: true });
    writeFileSync(
      config.credentialsPath,
      JSON.stringify({ url: `http://127.0.0.1:${port}`, token: 'a'.repeat(43) }),
    );

    const warned = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    runner = startRunner("console.log('result')");

    await eventually(() => !existsSync(config.credentialsPath));
    expect(warned.mock.calls.map(([message]) => String(message))).toContainEqual(
      expect.stringContaining(FORGOTTEN_BECAUSE.notPaired),
    );
    warned.mockRestore();
    await approve();
    await eventually(ready(api));
  });

  test('Given a Runner asking, when a wrong code is approved, then it is refused and the Runner keeps waiting with its code; when the API restarts meanwhile, the same code still pairs it', async () => {
    api = await startApi();
    runner = startRunner("console.log('result')");
    const code = await codeAskedBy(MACHINE);

    await expect(
      api.runners.pair(DEVELOPER_USER, { code: '0000-0000', replace: false }),
    ).rejects.toMatchObject({
      code: 'PAIRING_CODE_REFUSED',
    });
    await api.app.close();
    await new Promise((resolve) => setTimeout(resolve, 300));
    api = await startApi();
    await api.runners.pair(DEVELOPER_USER, { code, replace: true });
    await eventually(ready(api));

    expect(api.asking).not.toHaveBeenCalled();
  }, 20_000);

  test('Given a session running on a Runner, when its member revokes it, then the session ends at once, and the Runner, refused at its next request, stops the harness, forgets its credentials and asks to be paired again', async () => {
    // given: a harness that prints a line, then beats until it is stopped
    const beat = join(base, 'beat');
    api = await startApi();
    runner = startRunner(
      [
        "const fs = require('node:fs')",
        "console.log('init')",
        "console.error('working')",
        `setInterval(() => fs.writeFileSync(${JSON.stringify(beat)}, String(Date.now())), 50)`,
      ].join(';'),
    );
    await approve();
    await eventually(ready(api));
    const followed = recorder();
    const outcome = api.remote.run(developer, jobOf('run-5'), followed.report);
    await eventually(() => followed.lines.length === 1 && existsSync(beat));
    const token = tokenIn();

    // when
    await api.runners.revoke(DEVELOPER_USER);

    // then: the Runner app reads it revoked (D157), until it asks to be paired again
    expect(await outcome).toMatchObject({ failure: RUN_ENDINGS.runnerRevoked });
    await eventually(() => !existsSync(config.credentialsPath));
    expect(runner.state.value).toBe('revoked');
    await new Promise((resolve) => setTimeout(resolve, 300));
    const lastBeat = readFileSync(beat, 'utf8');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(readFileSync(beat, 'utf8')).toBe(lastBeat);
    await expect(api.remote.waitOf(developer)).resolves.toMatchObject({ state: 'not_paired' });
    const refused = await fetch(`http://127.0.0.1:${port}/api/runner/configuration`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(refused.status).toBe(401);
    expect(((await refused.json()) as { code: string }).code).toBe('RUNNER_REVOKED');
    await eventually(() => api?.asking.mock.calls.length === 2);
  }, 20_000);

  test("Given a control plane that no longer speaks this Runner's wire, when the Runner says hello, then it is refused RUNNER_TOO_OLD, says how to update itself and ends, its credentials kept; Settings › Runner shows its version, outdated (D117)", async () => {
    // given: paired with a control plane that speaks its wire, then started against one that does not
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));
    await runner.onModuleDestroy();
    await api.app.close();
    api = await startApi(new WireOlderThanAccepted());
    const exit = new RunnerExitService();

    // when
    runner = startRunner("console.log('result')", config, MACHINE, exit);

    // then
    const reason = await exit.asked;
    expect(reason).toContain('too old');
    expect(reason).toContain(RUNNER_UPDATE);
    expect(existsSync(config.credentialsPath)).toBe(true);
    expect(runner.isConnected()).toBe(false);
    expect((await api.runners.mine(DEVELOPER_USER)).runner).toMatchObject({
      version: '0.1.0',
      outdated: true,
    });
  }, 20_000);

  test('Given a Runner started by its service (D78), when its member revokes it, then it forgets its credentials and ends, asking for no new pairing nobody could approve', async () => {
    // given: paired in a terminal, then started by its service
    api = await startApi();
    runner = startRunner("console.log('result')");
    await approve();
    await eventually(ready(api));
    await runner.onModuleDestroy();
    const exit = new RunnerExitService();
    const served = startRunner("console.log('result')", config, MACHINE, exit);
    runner = served;
    await eventually(() => served.isConnected());
    const asked = api.asking.mock.calls.length;

    // when
    await api.runners.revoke(DEVELOPER_USER);

    // then
    await expect(exit.asked).resolves.toContain('Not paired, and started by its service');
    expect(existsSync(config.credentialsPath)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(api.asking.mock.calls.length).toBe(asked);
  }, 20_000);

  test("Given a member's Runner connected, when they pair another machine, then the first one is revoked, forgets its credentials and asks again, and the second one takes their jobs", async () => {
    api = await startApi();
    runner = startRunner("console.log('init'); console.log('result')");
    await approve();
    await eventually(ready(api));
    const other = runnerConfigIn(join(base, 'second-machine'));

    others.push(
      startRunner(
        "console.log('init'); console.error('on the second machine'); console.log('result')",
        other,
        'second-machine',
      ),
    );
    await approve(DEVELOPER_USER, 'second-machine');
    await eventually(() => !existsSync(config.credentialsPath));
    await eventually(ready(api));
    const { report, lines } = recorder();
    await api.remote.run(developer, jobOf('run-6'), report);

    expect(lines.map((line) => line.message)).toEqual(['on the second machine']);
    expect((await api.runners.mine(DEVELOPER_USER)).runner).toMatchObject({
      name: 'second-machine',
    });
    await eventually(
      () => api?.asking.mock.calls.filter(([body]) => body.name === MACHINE).length === 2,
    );
  }, 20_000);
});

describe("Two members' Runners on one machine, each with its data directory (D55)", () => {
  test("Given two members' Runners connected, when a job of each is handed over, then each runs on its owner's Runner", async () => {
    api = await startApi();
    const beas = runnerConfigIn(join(base, 'bea'));
    runner = startRunner(
      "console.log('init'); console.error('on the Runner of Dora'); console.log('result')",
    );
    others.push(
      startRunner(
        "console.log('init'); console.error('on the Runner of Bea'); console.log('result')",
        beas,
        'bea-laptop',
      ),
    );
    await approve();
    await approve(beaUser, 'bea-laptop');
    await eventually(ready(api));
    await eventually(ready(api, beaUser));

    const dora = recorder();
    const ofBea = recorder();
    await Promise.all([
      api.remote.run(developer, jobOf('run-7'), dora.report),
      api.remote.run(bea, jobOf('run-8'), ofBea.report),
    ]);

    expect(dora.lines.map((line) => line.message)).toEqual(['on the Runner of Dora']);
    expect(ofBea.lines.map((line) => line.message)).toEqual(['on the Runner of Bea']);
  }, 20_000);
});
