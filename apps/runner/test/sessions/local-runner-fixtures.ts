import type { DomainError } from '../../src/common/domain-error';
import { CaselessGlobUtils } from '../../src/sessions/utils/caseless-glob.utils';
import { homedir, userInfo } from 'node:os';
import { CommandSecretsService } from '../../src/sessions/command-secrets.service';
import { JsonFileService } from '../../src/common/json-file.service';
import { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import { ConfirmationLinesUtils } from '../../src/confirmations/utils/confirmation-lines.utils';
import { MachineKeyService } from '../../src/confirmations/machine-key.service';
import { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { writeFileSync } from 'node:fs';
import { MemberPolicyUtils } from '../../src/sessions/utils/member-policy.utils';
import { CacheHintsUtils } from '../../src/sessions/utils/cache-hints.utils';
import { RedactionUtils } from '../../src/sessions/utils/redaction.utils';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import type { RunnerConfig } from '../../src/config/config.interface';
import { HarnessAdapter } from '../../src/harnesses/harness.port';
import { HarnessBinaries } from '../../src/harnesses/harness-binaries.port';
import { HarnessAdapters } from '../../src/harnesses/harness-adapters';
import type {
  HarnessCheckResult,
  HarnessGuarantees,
} from '../../src/protocol/harnesses/harnesses.interface';
import type {
  HarnessEventParser,
  HarnessInvocation,
  HarnessRunSpec,
  PermissionVerdict,
} from '../../src/harnesses/harnesses.interface';
import type {
  PermissionPromptCall,
  PermissionPromptReading,
} from '../../src/harnesses/harnesses.types';
import { OutsideCommandsUtils } from '../../src/permissions/utils/outside-commands.utils';
import type { PermissionRequestsService } from '../../src/permissions/permission-requests.service';
import { permissionsOver } from '../permissions/permission-fixtures';
import type {
  HarnessEvent,
  HarnessServer,
  HarnessUsageReading,
  LoadedServer,
} from '../../src/protocol/harnesses/harnesses.types';
import type { Checkout } from '../../src/projects/checkout.port';
import { CloneCheckout } from '../../src/projects/clone-checkout/clone-checkout.adapter';
import { FolderCheckout } from '../../src/projects/folder-checkout/folder-checkout.adapter';
import { RepositoriesFolder } from '../../src/projects/repositories-folder.port';
import { SourceCheckout } from '../../src/projects/source-checkout/source-checkout.adapter';
import { CheckoutLayoutUtils } from '../../src/projects/utils/checkout-layout.utils';
import { CheckoutPlaceholdersUtils } from '../../src/projects/utils/checkout-placeholders.utils';
import { CloneFinderUtils } from '../../src/projects/utils/clone-finder.utils';
import { GitRemoteUtils } from '../../src/projects/utils/git-remote.utils';
import { CloneRemotesUtils } from '../../src/projects/utils/clone-remotes.utils';
import { MachineSettingsService } from '../../src/machine-settings/machine-settings.service';
import { MachineSettingsUtils } from '../../src/machine-settings/utils/machine-settings.utils';
import { LocalSecretsUtils } from '../../src/projects/utils/local-secrets.utils';
import { ManagedCloneUtils } from '../../src/projects/utils/managed-clone.utils';
import { RepositoryScannerUtils } from '../../src/projects/utils/repository-scanner.utils';
import { LocalRunner } from '../../src/sessions/local-runner.service';
import { HarnessProcessService } from '../../src/sessions/harness-process.service';
import { RunFilesService } from '../../src/sessions/run-files.service';
import { JobSpecUtils } from '../../src/sessions/utils/job-spec.utils';
import { NodePathUtils } from '../../src/sessions/utils/node-path.utils';
import { PromptRendererUtils } from '../../src/sessions/utils/prompt-renderer.utils';
import { CloneTurnsService } from '../../src/projects/clone-turns.service';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';
import type { TicketToolsServer } from '../../src/ticket-tools/ticket-tools.server';
import { NamedFilesUtils } from '../../src/sessions/utils/named-files.utils';
import { BoundedWalkUtils } from '../../src/sessions/utils/bounded-walk.utils';
import { WorkingFolderLinksUtils } from '../../src/sessions/utils/working-folder-links.utils';
import { SessionBusUtils } from '../../src/sessions/utils/session-bus.utils';
import { RunSandboxUtils } from '../../src/sessions/utils/run-sandbox.utils';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { ServedClonesUtils } from '../../src/projects/utils/served-clones.utils';
import { WorktreeFoldersUtils } from '../../src/projects/utils/worktree-folders.utils';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import { PrivateFolderUtils } from '../../src/common/utils/private-folder.utils';
import { WorktreeDenialsUtils } from '../../src/sessions/utils/worktree-denials.utils';
import { RunEnvironmentUtils } from '../../src/sessions/utils/run-environment.utils';
import { RunOutcomeUtils } from '../../src/sessions/utils/run-outcome.utils';
import { gitUtils, processUtils } from '../common/runner-utils';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { EgressService } from '../../src/egress/egress.service';
import { EgressProxyServer } from '../../src/egress/egress-proxy.server';
import { NetUpstream } from '../../src/egress/net/net-upstream.adapter';
import { DestinationsUtils } from '../../src/egress/utils/destinations.utils';
import { EgressRulesUtils } from '../../src/egress/utils/egress-rules.utils';
import { ProxyTargetUtils } from '../../src/egress/utils/proxy-target.utils';

// The harness of the Runner's session tests: ScriptHarnessAdapter, a Node script that prints the
// lines a test chose, what its parser makes of each line, and its account's usage.
//
// What the fake harness prints, line by line, and what its parser makes of each line.
export const EVENTS = new Map<string, HarnessEvent>([
  [
    'init-gmail',
    {
      type: 'init',
      sessionId: 'session-gmail',
      mcpServers: [
        { name: 'workflow', status: 'connected' },
        { name: 'claude.ai Gmail', status: 'connected' },
      ],
    },
  ],
  [
    'init',
    {
      type: 'init',
      sessionId: 'session-1',
      mcpServers: [{ name: 'workflow', status: 'connected' }],
    },
  ],
  [
    'key',
    { type: 'log', kind: 'text', message: 'the API key is in the environment', nested: false },
  ],
  [
    'no-key',
    { type: 'log', kind: 'text', message: 'no API key in the environment', nested: false },
  ],
  [
    'cargo-refused',
    {
      type: 'log',
      kind: 'tool_error',
      message: '✗ error: failed to create directory',
      nested: false,
      detail: `error: failed to create directory \`${`${homedir()}/.cargo/registry/src/index.crates.io-1/oorandom-11.1.5`}\`\n\nCaused by:\n  Operation not permitted (os error 1)`,
    },
  ],
  [
    'result',
    {
      type: 'result',
      isError: false,
      numTurns: 2,
      costUsd: 0.25,
      summary: 'done',
      permissionDenials: [],
    },
  ],
]);

// What the script harness's account has used of its plan.
export const SCRIPT_USAGE: HarnessUsageReading = {
  windows: [{ label: 'Current session', percent: 12, resets: null }],
  details: null,
};

// A harness that is a Node script: it prints the lines the test chose, and nothing of Claude Code.
// Started again, it runs the second script; the servers it is told it loaded unasked it hides from
// then on, unless it cannot (`hides`). The servers it is given are those a test names (`given`): a
// test of the init's check of them gives some (D182).
export class ScriptHarnessAdapter extends HarnessAdapter {
  readonly key = 'script';
  readonly apiKeyEnv = 'SCRIPT_API_KEY';
  readonly envToRemove: readonly string[] = [];
  readonly passedEnvPrefixes: readonly string[] = ['SCRIPT_'];
  readonly homeNoRead: readonly string[] = ['.script/login.json'];
  readonly reservedEnvPrefixes: readonly string[] = ['SCRIPT_'];
  readonly missingServersHelp = 'Fix them in the script';
  readonly guarantees: HarnessGuarantees = {
    files: ['read', 'edit_worktrees'],
    shell: ['none', 'confined'],
    git: ['none', 'history', 'own_branches'],
  };
  readonly specs: HarnessRunSpec[] = [];
  readonly remembered: string[] = [];
  startRefusal: DomainError | null = null;

  constructor(
    private readonly script: string,
    private readonly restartScript = script,
    private readonly hides = true,
    private readonly given: readonly string[] = [],
  ) {
    super();
  }

  resolveBinary(): Promise<string | null> {
    return Promise.resolve(process.execPath);
  }

  // Its own state refuses nothing; a test that needs a refusal says so.
  startRefusalOf(): Promise<DomainError | null> {
    return Promise.resolve(this.startRefusal);
  }

  check(): Promise<HarnessCheckResult> {
    return Promise.resolve({ ok: true, message: 'ready' });
  }

  // One server, authorized and connected.
  listServers(): Promise<HarnessServer[]> {
    return Promise.resolve([{ name: 'script server', status: 'connected' }]);
  }

  serverStatusOf(): HarnessCheckResult {
    return { ok: true, message: 'connected' };
  }

  // The plan of its account: one window, read without a session.
  readUsage(): Promise<HarnessUsageReading> {
    return Promise.resolve(SCRIPT_USAGE);
  }

  prepare(spec: HarnessRunSpec): Promise<HarnessInvocation> {
    this.specs.push(spec);
    const script = this.specs.length === 1 ? this.script : this.restartScript;
    return Promise.resolve({
      command: spec.binaryPath,
      args: ['-e', script],
      knownServers: Object.keys(spec.mcpServers).concat(this.remembered),
      givenServers: Array.from(this.given),
      env: { SCRIPT_SESSION: spec.prompt },
    });
  }

  rememberServers(_binaryPath: string, names: readonly string[]): void {
    names.filter(() => this.hides).forEach((name) => this.remembered.push(name));
  }

  // Its permission prompt (D154): a call names the command it asks to run outside the sandbox; one
  // naming none is refused at once.
  permissionReadingOf(call: PermissionPromptCall): PermissionPromptReading {
    return typeof call.command === 'string'
      ? { outcome: 'ask', kind: 'command', target: call.command, detail: null, exact: call.command }
      : { outcome: 'refused', message: 'nothing to ask' };
  }

  // The verdict as it came: what a test of the Runner reads back.
  permissionAnswerOf(verdict: PermissionVerdict): PermissionVerdict {
    return { allowed: verdict.allowed, message: verdict.message };
  }

  serversNotKnown(known: readonly string[], loaded: readonly string[]): string[] {
    return loaded.filter((name) => !known.includes(name));
  }

  // A given server its init does not list as connected, with the status it has (none: absent).
  serversMissing(given: readonly string[], loaded: readonly LoadedServer[]): string[] {
    return given
      .map((name) => loaded.find((server) => server.name === name) ?? { name, status: 'absent' })
      .filter((server) => server.status !== 'connected')
      .map((server) => `${server.name} (${server.status})`);
  }

  createParser(): HarnessEventParser {
    return {
      parseLine: (line) => {
        const event = EVENTS.get(line);
        return event ? [event] : [];
      },
    };
  }
}

// A clone at that path: a git repository whose origin is the remote (none: no remote).
export const cloneAt = (path: string, remoteUrl: string | null): void => {
  mkdirSync(path, { recursive: true });
  execFileSync('git', ['init', '-q', path]);
  if (remoteUrl) {
    execFileSync('git', ['-C', path, 'remote', 'add', 'origin', remoteUrl]);
  }
};

// The repositories folder a test sets: always the same.
export class FixedFolder extends RepositoriesFolder {
  constructor(private readonly root: string | null) {
    super();
  }

  path(): Promise<string | null> {
    return Promise.resolve(this.root);
  }
}

// The harness found as its adapter detects it, nothing set on the Harness page.
export class DetectedBinaries extends HarnessBinaries {
  constructor(private readonly registry: HarnessAdapters) {
    super();
  }

  find(key: string): Promise<string | null> {
    return this.registry.get(key).resolveBinary(null);
  }
}

// The checkout of the Runner over a repositories folder: the clones found by their git remote, with
// no database.
export const folderCheckoutOver = ({
  reposRoot,
  plansDir,
}: {
  reposRoot: string | null;
  plansDir: string;
}): FolderCheckout => {
  const remotes = new GitRemoteUtils();
  return new FolderCheckout(
    new FixedFolder(reposRoot),
    new RepositoryScannerUtils(
      gitUtils(),
      new RealPathUtils(new FileFailureUtils()),
      new OptionalUtils(),
    ),
    new CloneFinderUtils(remotes),
    layoutOver(plansDir),
    new LocalSecretsUtils(gitUtils()),
  );
};

// The working areas of the sessions, their plans in this folder.
export const layoutOver = (plansDir: string): CheckoutLayoutUtils =>
  new CheckoutLayoutUtils(
    { plansDir } as RunnerConfig,
    new CheckoutPlaceholdersUtils(),
    new WorktreeFoldersUtils(),
    new PathContainmentUtils(),
  );

// The checkout of the Runner's own clones (D83), in this folder, with this git — the real one but for
// what a test cannot reach (a code host over SSH).
export const cloneCheckoutOver = ({
  clonesDir,
  plansDir,
  git = new ManagedCloneUtils(gitUtils()),
  secrets = new LocalSecretsUtils(gitUtils()),
}: {
  clonesDir: string;
  plansDir: string;
  git?: ManagedCloneUtils;
  secrets?: LocalSecretsUtils;
}): CloneCheckout =>
  new CloneCheckout(
    { clonesDir } as RunnerConfig,
    git,
    new GitRemoteUtils(),
    layoutOver(plansDir),
    secrets,
    new CloneTurnsService(),
    gitUtils(),
    new RealPathUtils(new FileFailureUtils()),
  );

// LocalRunner, as the Runner process runs a job, over a harness that is a script and the clones of a
// repositories folder.
export const localRunnerOver = ({
  adapter,
  reposRoot,
  dataDir,
  checkout,
  sessions = new RunningSessionsService(),
  confirmations = machineConfirmationsOver(dataDir),
  permissions = permissionsOver(confirmations).requests,
}: {
  adapter: ScriptHarnessAdapter;
  reposRoot: string;
  dataDir: string;
  checkout?: Checkout;
  // What the Runner's MCP server would answer a session with (D86).
  sessions?: RunningSessionsService;
  // What the machine confirmed of its member's Policy (D160): by default, nothing, and no Runner app.
  confirmations?: MachineConfirmationsService;
  // Its sessions' Permission requests (D154): by default, an API never reached.
  permissions?: PermissionRequestsService;
}) => {
  const config = {
    runsDir: `${dataDir}/runs`,
    plansDir: `${dataDir}/plans`,
    tmpDir: `${dataDir}-tmp`,
    machineSettingsPath: `${dataDir}/runner/settings.json`,
    uid: userInfo().uid,
    clonesDir: `${dataDir}-clones`,
    dataDir,
    // A sandbox that reads the names: a test of LocalRunner never walks the home (NamedFilesUtils).
    platform: 'darwin',
    serviceApiDir: null,
    environment: {},
  } as RunnerConfig;
  const registry = new HarnessAdapters([adapter]);
  const processes = processUtils();
  return new LocalRunner(
    config,
    registry,
    new DetectedBinaries(registry),
    checkout ??
      new SourceCheckout(
        folderCheckoutOver({ reposRoot, plansDir: config.plansDir }),
        cloneCheckoutOver({ clonesDir: config.clonesDir, plansDir: config.plansDir }),
      ),
    new RunSandboxUtils(new PathContainmentUtils(), new CaselessGlobUtils()),
    new WorktreeDenialsUtils(
      { path: () => Promise.resolve(reposRoot) } as RepositoriesFolder,
      new ServedClonesUtils(
        config,
        new RepositoryScannerUtils(
          gitUtils(),
          new RealPathUtils(new FileFailureUtils()),
          new OptionalUtils(),
        ),
        new WorktreeFoldersUtils(),
        new RealPathUtils(new FileFailureUtils()),
        new OptionalUtils(),
        new FileFailureUtils(),
      ),
      new RealPathUtils(new FileFailureUtils()),
      new FileFailureUtils(),
    ),
    new JobSpecUtils(new PromptRendererUtils(), new BearerUtils()),
    new HarnessProcessService(
      processes,
      new RunEnvironmentUtils(new NodePathUtils(), new EnvironmentUtils()),
      new RunOutcomeUtils(),
      new RedactionUtils(),
      new CacheHintsUtils(),
    ),
    new RunFilesService(config, new PathContainmentUtils(), new PrivateFolderUtils()),
    processes,
    sessions,
    RUNNER_TOOLS_AT,
    new NamedFilesUtils(new BoundedWalkUtils(new OptionalUtils())),
    new OptionalUtils(),
    egressService(),
    memberPolicyUtils(),
    new CommandSecretsService(
      processes,
      new RunEnvironmentUtils(new NodePathUtils(), new EnvironmentUtils()),
      memberPolicyUtils(),
    ),
    confirmations,
    new RunOutcomeUtils(),
    permissions,
    new CloneRemotesUtils(gitUtils(), new GitRemoteUtils()),
    new MachineSettingsService(config, new JsonFileService(), new MachineSettingsUtils()),
    new WorkingFolderLinksUtils(
      new BoundedWalkUtils(new OptionalUtils()),
      new PathContainmentUtils(),
      new FileFailureUtils(),
    ),
    new SessionBusUtils(),
  );
};

// The Machine confirmations of a machine paired already (D160), in its data folder: none confirmed yet.
export const machineConfirmationsOver = (dataDir: string): MachineConfirmationsService => {
  const config = {
    credentialsPath: `${dataDir}/runner/credentials.json`,
    confirmationsPath: `${dataDir}/runner/confirmations.json`,
    machineKeyPath: `${dataDir}/runner/machine.key`,
  } as RunnerConfig;
  mkdirSync(`${dataDir}/runner`, { recursive: true });
  writeFileSync(
    config.credentialsPath,
    JSON.stringify({
      url: 'http://127.0.0.1:4100',
      token: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O',
    }),
  );
  const files = new JsonFileService();
  return new MachineConfirmationsService(
    config,
    files,
    new RunnerCredentialsUtils(config, files),
    new ConfirmationLinesUtils(),
    new OptionalUtils(),
    new MachineKeyService(config, new ConfirmationLinesUtils()),
  );
};

// The code's fixed limits on a member's Policy (D153).
export const memberPolicyUtils = (): MemberPolicyUtils =>
  new MemberPolicyUtils(new OutsideCommandsUtils(), new OptionalUtils());

// The local API's port no destination rule opens (D153): this machine's API.
export const EGRESS_CONFIG = { localApiUrl: 'http://127.0.0.1:4100' } as RunnerConfig;

// The Runner's egress on this machine's network, as the Runner builds it (D133).
export const egressService = (): EgressService =>
  new EgressService(
    EGRESS_CONFIG,
    new EgressProxyServer(
      new ProxyTargetUtils(),
      new EgressRulesUtils(),
      new DestinationsUtils(),
      new NetUpstream(),
      new ErrorUtils(),
    ),
    new DestinationsUtils(),
    new ErrorUtils(),
  );

// The Runner's server as a session's configuration names it, its tools and its relay of the workflow
// MCP server (D94): a test of LocalRunner reaches neither.
export const RUNNER_TOOLS_URL = 'http://127.0.0.1:4199/mcp';
export const RUNNER_RELAY_URL = 'http://127.0.0.1:4199/workflow';
const RUNNER_TOOLS_AT = {
  toolsUrl: () => RUNNER_TOOLS_URL,
  relayUrl: () => RUNNER_RELAY_URL,
} as TicketToolsServer;
