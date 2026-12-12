import 'reflect-metadata';
import { join } from 'node:path';
import { userInfo } from 'node:os';
import { vi } from 'vitest';
import { CommandSecretsService } from '@runner/src/sessions/command-secrets.service';
import { MachineConfirmationsService } from '@runner/src/confirmations/machine-confirmations.service';
import { ConfirmationLinesUtils } from '@runner/src/confirmations/utils/confirmation-lines.utils';
import { MachineKeyService } from '@runner/src/confirmations/machine-key.service';
import { PermissionRequestsService } from '@runner/src/permissions/permission-requests.service';
import { OutsideCommandsUtils } from '@runner/src/permissions/utils/outside-commands.utils';
import { PermissionAsksUtils } from '@runner/src/permissions/utils/permission-asks.utils';
import { RedactionUtils } from '@runner/src/sessions/utils/redaction.utils';
import { ErrorUtils as RunnerErrorUtils } from '@runner/src/common/utils/error.utils';
import { JsonFileService } from '@runner/src/common/json-file.service';
import { RunnerExitService } from '@runner/src/common/runner-exit.service';
import { FileFailureUtils } from '@runner/src/common/utils/file-failure.utils';
import { ProcessUtils } from '@runner/src/common/utils/process.utils';
import type { RunnerConfig } from '@runner/src/config/config.interface';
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
import { RunnerConnectionService } from '@runner/src/connection/runner-connection.service';
import { HeldRunsService } from '@runner/src/connection/held-runs.service';
import { JobTenantUtils } from '@runner/src/connection/utils/job-tenant.utils';
import { RunnerEventsService } from '@runner/src/connection/runner-events.service';
import { RunnerJournalService } from '@runner/src/control-plane/outbox/runner-journal.service';
import { RunnerOutboxService } from '@runner/src/control-plane/outbox/runner-outbox.service';
import { PauseUtils } from '@runner/src/common/utils/pause.utils';
import { ReconnectUtils } from '@runner/src/connection/utils/reconnect.utils';
import { JobReadingUtils } from '@runner/src/connection/utils/job-reading.utils';
import { SseParserUtils } from '@runner/src/control-plane/utils/sse-parser.utils';
import { LocalRunner } from '@runner/src/sessions/local-runner.service';
import { HarnessProcessService } from '@runner/src/sessions/harness-process.service';
import { RunFilesService } from '@runner/src/sessions/run-files.service';
import { JobSpecUtils } from '@runner/src/sessions/utils/job-spec.utils';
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
import { CloneTurnsService } from '@runner/src/projects/clone-turns.service';
import { TicketRepositoryUtils } from '@runner/src/projects/utils/ticket-repository.utils';
import { RunnerWorktreesService } from '@runner/src/worktrees/runner-worktrees.service';
import { WorktreeListingService } from '@runner/src/worktrees/worktree-listing.service';
import { TicketWorktreeStrategy } from '@runner/src/worktrees/ticket-worktree.strategy';
import { AutoResolverWorktreeStrategy } from '@runner/src/worktrees/auto-resolver-worktree.strategy';
import { WorktreeGitUtils } from '@runner/src/worktrees/utils/worktree-git.utils';
import { WorktreePlacesUtils } from '@runner/src/worktrees/utils/worktree-places.utils';
import { NodePathUtils } from '@runner/src/sessions/utils/node-path.utils';
import { PromptRendererUtils } from '@runner/src/sessions/utils/prompt-renderer.utils';
import { RunEnvironmentUtils } from '@runner/src/sessions/utils/run-environment.utils';
import { RunOutcomeUtils } from '@runner/src/sessions/utils/run-outcome.utils';
import { EnvironmentUtils } from '@runner/src/common/utils/environment.utils';
import { BearerUtils } from '@runner/src/common/utils/bearer.utils';
import { OptionalUtils } from '@runner/src/common/utils/optional.utils';
import { CacheHintsUtils } from '@runner/src/sessions/utils/cache-hints.utils';
import { CaselessGlobUtils } from '@runner/src/sessions/utils/caseless-glob.utils';
import { BoundedWalkUtils } from '@runner/src/sessions/utils/bounded-walk.utils';
import { WorkingFolderLinksUtils } from '@runner/src/sessions/utils/working-folder-links.utils';
import { SessionBusUtils } from '@runner/src/sessions/utils/session-bus.utils';
import {
  memberPolicyUtils,
  RUNNER_RELAY_URL,
  RUNNER_TOOLS_URL,
  ScriptHarnessAdapter,
} from '@runner/test/sessions/local-runner-fixtures';
import { gitUtils } from '@runner/test/common/runner-utils';
import type { RealRunner } from './support.interface';

// A real Runner in this process (D172; in-process, as the API's runner-link.spec runs one): the Runner's own classes — its client of the control plane, its pairing,
// its connection, its outbox, its sessions — built as RunnerModule builds them, over the Runner's
// script harness (a Node script the tests write) instead of a CLI, on a data folder of the test's,
// started with the fake's URL and its machine's name. It asks to be paired every 50 ms rather than
// every 3 s, and never opens a browser. The code it printed is read from its client, as the person
// reads it on their terminal.

// The Runner's configuration on a data folder of the test's.
const configIn = (dir: string): RunnerConfig => ({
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
});

// A pause of the Runner's that waits 50 ms whatever it is asked, every method of PauseUtils kept.
class QuickPause extends PauseUtils {
  override for(): Promise<void> {
    return super.for(50);
  }
}
const quickPause = new QuickPause();
const errors = (): RunnerErrorUtils => new RunnerErrorUtils();
const realPaths = (): RealPathUtils => new RealPathUtils(new FileFailureUtils());
const environment = (): RunEnvironmentUtils =>
  new RunEnvironmentUtils(new NodePathUtils(), new EnvironmentUtils());

// A real Runner started against the fake's URL in the test's process, its own classes built as
// `RunnerModule` builds them over its script harness: the code it printed to be paired, and its
// stop.
export const startRealRunner = (
  url: string,
  name: string,
  dataDir: string,
  script: string,
): RealRunner => {
  const config = configIn(dataDir);
  const credentials = new RunnerCredentialsUtils(config, new JsonFileService());
  const client = new HttpControlPlane(credentials, new BearerUtils(), new SseParserUtils());
  const asked = vi.spyOn(client, 'requestPairing');
  const registry = new HarnessAdapters([new ScriptHarnessAdapter(script)]);
  const processes = new ProcessUtils(new PauseUtils());
  const git = gitUtils(processes);
  const remotes = new GitRemoteUtils();
  const scanner = (): RepositoryScannerUtils =>
    new RepositoryScannerUtils(git, realPaths(), new OptionalUtils());
  const sessions = new RunningSessionsService();
  const servedClones = new ServedClonesUtils(
    config,
    scanner(),
    new WorktreeFoldersUtils(),
    realPaths(),
    new OptionalUtils(),
    new FileFailureUtils(),
  );
  const outbox = new RunnerOutboxService(client, new PauseUtils(), new TextUtils());
  const permissions = new PermissionRequestsService(
    outbox,
    new PermissionAsksUtils(new OutsideCommandsUtils(), new TextUtils()),
    new OptionalUtils(),
  );
  const machineSettings = new MachineSettingsService(
    config,
    new JsonFileService(),
    new MachineSettingsUtils(),
  );
  const binaries = new ConfiguredHarnessBinaries(machineSettings, registry);
  const local = new LocalRunner(
    config,
    registry,
    binaries,
    new FolderCheckout(
      new ApiRepositoriesFolder(client),
      scanner(),
      new CloneFinderUtils(remotes),
      new CheckoutLayoutUtils(
        config,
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
      realPaths(),
      new FileFailureUtils(),
    ),
    new JobSpecUtils(new PromptRendererUtils(), new BearerUtils()),
    new HarnessProcessService(
      processes,
      environment(),
      new RunOutcomeUtils(),
      new RedactionUtils(),
      new CacheHintsUtils(),
    ),
    new RunFilesService(config, new PathContainmentUtils(), new PrivateFolderUtils()),
    processes,
    sessions,
    { toolsUrl: () => RUNNER_TOOLS_URL, relayUrl: () => RUNNER_RELAY_URL } as TicketToolsServer,
    new NamedFilesUtils(new BoundedWalkUtils(new OptionalUtils())),
    new OptionalUtils(),
    new EgressService(
      config,
      new EgressProxyServer(
        new ProxyTargetUtils(),
        new EgressRulesUtils(),
        new DestinationsUtils(),
        new NetUpstream(),
        errors(),
      ),
      new DestinationsUtils(),
      errors(),
    ),
    memberPolicyUtils(),
    new CommandSecretsService(processes, environment(), memberPolicyUtils()),
    new MachineConfirmationsService(
      config,
      new JsonFileService(),
      credentials,
      new ConfirmationLinesUtils(),
      new OptionalUtils(),
      new MachineKeyService(config, new ConfirmationLinesUtils()),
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
    errors(),
    new HarnessReportBoundsUtils(new TextUtils()),
    new CoalesceUtils(),
    config,
  );
  const scans = new RunnerScanService(
    client,
    scanner(),
    errors(),
    new TextUtils(),
    new CoalesceUtils(),
  );
  const worktreeGit = new WorktreeGitUtils(git);
  const places = new WorktreePlacesUtils(realPaths());
  const worktrees = new RunnerWorktreesService(
    client,
    new WorktreeListingService(
      servedClones,
      new CloneTurnsService(),
      realPaths(),
      new TicketWorktreeStrategy(
        new WorktreeFoldersUtils(),
        realPaths(),
        new TicketRepositoryUtils(git, realPaths()),
        worktreeGit,
        places,
      ),
      new AutoResolverWorktreeStrategy(
        new WorktreeFoldersUtils(),
        realPaths(),
        scanner(),
        worktreeGit,
        places,
      ),
    ),
    sessions,
    errors(),
    new TextUtils(),
    new CoalesceUtils(),
  );
  const held = new HeldRunsService(
    local,
    outbox,
    new RunnerJournalService(new JsonFileService(), errors(), config),
    worktrees,
    errors(),
    new JobTenantUtils(),
  );
  const exit = new RunnerExitService();
  const options = { url, urlGiven: true, name, browser: false, mode: 'terminal' as const };
  const pairing = new RunnerPairingService(
    client,
    credentials,
    quickPause,
    errors(),
    new PairingBrowserUtils(new ProcessUtils(new PauseUtils()), new EnvironmentUtils(), options),
    new PairingStartUtils(),
    exit,
    options,
  );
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
    errors(),
    pairing,
    exit,
    config,
  );
  connection.onApplicationBootstrap();
  return {
    // The code it printed last, once it asked to be paired.
    printedCode: async () => {
      const result = asked.mock.results.at(-1);
      return result === undefined ? null : (await result.value).code;
    },
    stop: () => connection.onModuleDestroy(),
  };
};
