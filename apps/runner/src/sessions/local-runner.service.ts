import { type BeforeApplicationShutdown, Inject, Injectable } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { homedir, userInfo } from 'node:os';
import { assertFound, assertNoRefusal } from '../common/assert';
import type {
  RunFailure,
  RunJob,
  RunnerResult,
  RunReporter,
} from '../protocol/runs/runs.interface';
import { OptionalUtils } from '../common/utils/optional.utils';
import { ProcessUtils } from '../common/utils/process.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { HarnessAdapters } from '../harnesses/harness-adapters';
import { HarnessBinaries } from '../harnesses/harness-binaries.port';
import { HarnessBinaryNotFound } from '../harnesses/harnesses.errors';
import { Checkout } from '../projects/checkout.port';
import { EgressService } from '../egress/egress.service';
import { MachineConfirmationsService } from '../confirmations/machine-confirmations.service';
import { PERMISSION_CONNECT_HOLD_MS } from '../egress/egress.constants';
import { PermissionRequestsService } from '../permissions/permission-requests.service';
import type { SandboxReport } from '../protocol/sandbox/sandbox.types';
import { RunningSessionsService } from '../ticket-tools/running-sessions.service';
import { TicketToolsServer } from '../ticket-tools/ticket-tools.server';
import { CommandSecretsService } from './command-secrets.service';
import { HarnessProcessService } from './harness-process.service';
import { RunFilesService } from './run-files.service';
import { UNKNOWN_SERVERS_RESTARTS } from './sessions.constants';
import { CODE_HOSTS_UNREACHABLE } from '../code-hosts/code-hosts.constants';
import { CloneRemotesUtils } from '../projects/utils/clone-remotes.utils';
import { MachineSettingsService } from '../machine-settings/machine-settings.service';
import type {
  ActiveJob,
  JobAttempt,
  JobInArea,
  JobInSandbox,
  JobOutput,
  SandboxPlace,
} from './sessions.interface';
import { JobSpecUtils } from './utils/job-spec.utils';
import { MemberPolicyUtils } from './utils/member-policy.utils';
import { NamedFilesUtils } from './utils/named-files.utils';
import { RunOutcomeUtils } from './utils/run-outcome.utils';
import { RunSandboxUtils } from './utils/run-sandbox.utils';
import { WorktreeDenialsUtils } from './utils/worktree-denials.utils';
import { WorkingFolderLinksUtils } from './utils/working-folder-links.utils';
import { SessionBusUtils } from './utils/session-bus.utils';

// What runs a job on this machine: the Runner process runs every job it receives with it
// (HeldRunsService.take). It resolves the harness of a job by its key and finds its CLI on this
// machine, finds where the run works through the checkout, fills the paths into the prompt (JobSpecUtils), writes the run's
// files under <dataDir>/runs/<id> (RunFilesService), starts the harness in a process group of its own
// and reports what it prints, its lines numbered after the job's logSeq (HarnessProcessService), and
// stops it on a cancel, on the timeout of the actor, or when its process stops.
@Injectable()
export class LocalRunner implements BeforeApplicationShutdown {
  // The jobs running now: what a cancel can reach.
  private readonly active = new Map<string, ActiveJob>();

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly harnesses: HarnessAdapters,
    private readonly binaries: HarnessBinaries,
    private readonly checkout: Checkout,
    private readonly sandboxes: RunSandboxUtils,
    private readonly denials: WorktreeDenialsUtils,
    private readonly specs: JobSpecUtils,
    private readonly harnessProcess: HarnessProcessService,
    private readonly files: RunFilesService,
    private readonly processes: ProcessUtils,
    private readonly sessions: RunningSessionsService,
    private readonly toolsServer: TicketToolsServer,
    private readonly namedFiles: NamedFilesUtils,
    private readonly optional: OptionalUtils,
    private readonly egress: EgressService,
    private readonly memberPolicy: MemberPolicyUtils,
    private readonly commandSecrets: CommandSecretsService,
    private readonly confirmations: MachineConfirmationsService,
    private readonly outcomes: RunOutcomeUtils,
    private readonly permissions: PermissionRequestsService,
    private readonly cloneRemotes: CloneRemotesUtils,
    private readonly machineSettings: MachineSettingsService,
    private readonly links: WorkingFolderLinksUtils,
    private readonly sessionBus: SessionBusUtils,
  ) {}

  // Its process is stopping: every harness and what it started is stopped, and waited for, so that
  // no agent goes on working once it is gone — and so are the jobs, until their files are removed.
  // A job between two starts of its harness, or still writing its files, is told to stop too, so
  // that it never spawns one; a harness that already exited is not waited for.
  async beforeApplicationShutdown(): Promise<void> {
    const jobs = Array.from(this.active.values());
    jobs.forEach((job) => {
      job.stopReason = 'shutdown';
      job.stopping.abort();
    });
    const running = jobs.flatMap(({ child }) =>
      child && child.exitCode === null && child.signalCode === null ? [child] : [],
    );
    await Promise.all(running.map((child) => this.processes.stopGroup(child)));
    await Promise.all(jobs.map(({ ended }) => ended));
  }

  cancel(runId: string): boolean {
    const active = this.active.get(runId);
    if (!active) {
      return false;
    }
    // A job whose files are still being written has no process yet, and will not spawn one.
    active.stopReason = 'cancelled';
    active.stopping.abort();
    this.harnessProcess.terminate(active.child);
    return true;
  }

  // The files of every run it does not hold: what a job ended with no chance to remove them left
  // under <dataDir>/runs (a kill -9 of its process), with their credentials and run token. The runs
  // whose files were removed.
  removeFilesNotHeld(): Promise<string[]> {
    return this.files.removeAllBut((runId) => this.active.has(runId));
  }

  run(job: RunJob, report: RunReporter): Promise<RunnerResult> {
    const active: ActiveJob = {
      child: null,
      stopReason: null,
      stopping: new AbortController(),
      ended: Promise.resolve(),
      waitedMs: 0,
    };
    this.active.set(job.runId, active);
    // What failed once it was stopped — its checkout, the wait for its machine's confirmation, its
    // command secrets — ends as its stop says, never as a job its Runner refused (not_started).
    const outcome = this.runHeld(job, report, active).catch(
      (error: unknown) =>
        this.outcomes.stoppedResultOf(active.stopReason, job.timeoutMs) ?? Promise.reject(error),
    );
    active.ended = outcome.then(
      () => undefined,
      () => undefined,
    );
    return outcome;
  }

  private async runHeld(
    job: RunJob,
    report: RunReporter,
    active: ActiveJob,
  ): Promise<RunnerResult> {
    try {
      // Its private folders, each one folder under its root, or the job is refused before anything
      // (D176).
      const filesDir = this.files.dirOf(job.runId);
      const tmpDir = this.files.tmpDirOf(job.runId);
      const adapter = this.harnesses.get(job.harnessKey);
      // The code's fixed limits, whatever the job says (D153), its harness's variables among
      // them: a job asking past them never starts.
      assertNoRefusal(this.memberPolicy.refusalOf(job.memberPolicy, adapter.reservedEnvPrefixes));
      const binaryPath = assertFound(
        await this.binaries.find(job.harnessKey),
        () => new HarnessBinaryNotFound(job.harnessKey),
      );
      const area = await this.checkout.resolve(job.workspace, active.stopping.signal);
      // What the tools of its MCP server answer the session with, by its run token (D86).
      this.sessions.hold(job.secrets.runToken, {
        runId: job.runId,
        tenant: job.tenant?.name ?? null,
        tickets: area.tickets,
        slotDir: area.paths.worktreesDir ?? null,
        stopping: active.stopping.signal,
      });
      try {
        return await this.runIn({
          job,
          report,
          active,
          adapter,
          binaryPath,
          area,
          filesDir,
          tmpDir,
        });
      } finally {
        // What it asked and was not answered is denied, and what its member answered forgotten (D154).
        this.permissions.close(job.runId);
        this.sessions.release(job.secrets.runToken);
        this.checkout.release(area);
      }
    } finally {
      this.active.delete(job.runId);
      // The settings and the MCP config, which hold the credentials and the run token.
      await this.files.remove(job.runId);
    }
  }

  // The job in the working area its checkout resolved, until its harness is over: what the checkout
  // had to say first (a fetch that failed) opens its log. A confined session's network goes through a
  // proxy of the Runner's, opened before its harness and closed after it (D133): its refusals are lines
  // of the log, and what it counted goes with the result.
  private async runIn({
    job,
    report,
    active,
    adapter,
    binaryPath,
    area,
    filesDir,
    tmpDir,
  }: JobInArea): Promise<RunnerResult> {
    for (const dir of area.ensureDirs) {
      await mkdir(dir, { recursive: true });
    }
    // Its own TMPDIR, the user's alone.
    await this.files.makeTmpDir(job.runId);
    const output: JobOutput = {
      result: null,
      lastStderr: '',
      sessionId: null,
      seq: job.logSeq,
      unknownServers: [],
      missingServers: [],
      secretValues: {},
      hintedCaches: [],
    };
    const tell = (message: string): void =>
      this.harnessProcess.report({
        report,
        output,
        entry: { kind: 'system', message, nested: false },
      });
    area.notices.forEach(tell);
    // What its machine confirmed of its Policy (D160), asked of the Runner app before anything runs
    // outside the sandbox: a command refused stays in it, a command secret refused ends the run.
    const machine = await this.confirmations.grantsOf({
      runId: job.runId,
      tickets: area.tickets.map((ticket) => ticket.key),
      grants: job.memberPolicy,
      signal: active.stopping.signal,
      timeoutMs: job.timeoutMs,
      tell,
    });
    active.waitedMs = machine.waitedMs;
    // Its command secrets, run before its harness (D153): their values reach its environment, and
    // its log names each by its variable only.
    output.secretValues = await this.commandSecrets.valuesOf(
      machine.grants.secrets,
      active.stopping.signal,
    );
    machine.grants.secrets.forEach((secret) =>
      tell(`$${secret.variable} filled by its member's command, run outside the sandbox`),
    );
    // What it asks beyond its job, from now until it ends (D154): through its harness's permission
    // prompt and its proxy, told in its log, what leaves the Runner redacted of its command secrets — a
    // session granted ask_permission; another, of a control plane before D154, asks nothing.
    const asks = this.specs.asksPermissions(job.policy);
    this.permissions.open({
      runId: job.runId,
      tickets: area.tickets.map((ticket) => ticket.key),
      timeoutMs: job.timeoutMs,
      stopping: active.stopping.signal,
      tell,
      redact: (text) => this.harnessProcess.redacted(text, output),
      prompt: adapter,
      asks,
    });
    const mode = this.sandboxes.modeOf(job.policy);
    // The hosts it never reaches: its job's, the code hosts and its clones' remotes' — the job
    // can only add to them.
    const unreachableHosts = Array.from(
      new Set(
        job.unreachableHosts.concat(
          CODE_HOSTS_UNREACHABLE,
          await this.cloneRemotes.hostsOf(area.clones),
        ),
      ),
    );
    const egress = await this.egress.open({
      runId: job.runId,
      mode,
      unreachableHosts,
      allowedDestinations: job.memberPolicy.destinations,
      onRefused: tell,
      asking: {
        asks,
        holdMs: PERMISSION_CONNECT_HOLD_MS,
        ask: (destination, hold) => this.permissions.destination(job.runId, destination, hold),
      },
    });
    let failure: RunFailure | null;
    let sandboxReport: SandboxReport;
    try {
      failure = await this.runConfined(
        {
          job,
          area,
          outsideCommands: machine.grants.commands,
          adapter,
          binaryPath,
          report,
          output,
          active,
          filesDir,
          tmpDir,
          unreachableHosts,
        },
        egress.port,
      );
    } finally {
      sandboxReport = await this.egress.close(job.runId);
    }
    return {
      result: output.result,
      failure: failure?.message ?? null,
      failureKind: failure?.kind ?? null,
      sessionId: output.sessionId,
      sandbox: sandboxReport,
    };
  }

  // The harness started in the sandbox its policy asks, its network through the proxy at proxyPort.
  private async runConfined(
    {
      job,
      area,
      outsideCommands,
      adapter,
      binaryPath,
      report,
      output,
      active,
      filesDir,
      tmpDir,
      unreachableHosts,
    }: JobInSandbox,
    proxyPort: number | null,
  ): Promise<RunFailure | null> {
    // What this machine says of itself: read at each job, so that a change applies to the next.
    const settings = this.machineSettings.read();
    const place: SandboxPlace = {
      home: homedir(),
      dataDir: this.config.dataDir,
      writable: area.writable,
      tmpDir,
      // What the machine's settings add.
      machineCaches: settings.caches,
      machineNoRead: settings.noRead,
      sessionBus: this.sessionBus.pathsOf({
        platform: this.config.platform,
        uid: this.config.uid,
        runtimeDir: this.config.environment.XDG_RUNTIME_DIR,
      }),
      harnessNoRead: adapter.homeNoRead,
      clones: area.clones,
      localSecrets: area.localSecrets,
      tickets: area.tickets,
      otherSlotsTickets: area.otherSlotsTickets,
      otherWorktrees: await this.denials.of(area.paths.worktreesDir ?? null),
      unreachableHosts,
      proxyPort,
      outsideCommands,
      namedFiles: await this.namedFiles.of({
        platform: this.config.platform,
        roots: [homedir()].concat(this.optional.listOf(this.config.serviceApiDir)),
        skipped: [this.config.dataDir],
      }),
    };
    const sandbox = this.sandboxes.of(job.policy, place);
    // One table of rules, the sandbox's and the permissions'; no folder it protects is ever a
    // working folder of the session, but its clones, given for their guidance.
    const denials = this.sandboxes.denialsOf(job.policy, place);
    assertNoRefusal(
      this.sandboxes.addDirsRefusalOf({
        policy: job.policy,
        addDirs: area.addDirs,
        denials,
        clones: area.clones,
      }),
    );
    // No link of its working folders lands on what it may not read: Claude Code matches a
    // CLAUDE.md's import against its rules as written, then follows the link.
    const workingFolders = [area.cwd].concat(area.addDirs, area.writable, area.clones);
    assertNoRefusal(
      await this.links.refusalOf({
        roots: workingFolders,
        denials,
        owner: { home: homedir(), user: userInfo().username },
        machineLinkAllow: settings.linkAllow,
        writableCaches: this.sandboxes.writableCachesOf(place),
      }),
    );
    // Nor may its harness, by its own state, import files outside them: read before every
    // session, a state it cannot read refusing it.
    assertNoRefusal(
      await adapter.startRefusalOf({
        cwd: area.cwd,
        workingFolders,
        home: homedir(),
        environment: this.config.environment,
      }),
    );
    return this.runAttempt(
      {
        job,
        area,
        adapter,
        binaryPath,
        prepare: () =>
          adapter.prepare(
            this.specs.specOf({
              job,
              area,
              binaryPath,
              sandbox,
              denials,
              filesDir,
              toolsUrl: () => this.toolsServer.toolsUrl(),
              relayUrl: () => this.toolsServer.relayUrl(),
            }),
          ),
        report,
        output,
        active,
        tmpDir,
        machineVariables: settings.variables,
      },
      UNKNOWN_SERVERS_RESTARTS,
    );
  }

  // A session whose harness loaded MCP servers nothing hid — a WebSocket server `claude mcp list`
  // does not print, a connector of an account logged in meanwhile — is stopped at its start, before
  // its agent works, and started again with them hidden (the adapter remembers them); one that meets
  // servers nothing hid again fails, naming them.
  private async runAttempt(attempt: JobAttempt, restartsLeft: number): Promise<RunFailure | null> {
    const { active, output, report } = attempt;
    const failure = await this.harnessProcess.run({
      job: attempt.job,
      area: attempt.area,
      adapter: attempt.adapter,
      binaryPath: attempt.binaryPath,
      invocation: await attempt.prepare(),
      report: attempt.report,
      output: attempt.output,
      active: attempt.active,
      tmpDir: attempt.tmpDir,
      machineVariables: attempt.machineVariables,
    });
    if (active.stopReason !== 'unknown_servers' || restartsLeft === 0) {
      return failure;
    }
    const unknown = output.unknownServers;
    // Nothing of the session stopped is the run's: its result, its last error line, its conversation.
    // Cleared before anything is told, so that a stop heard meanwhile (a cancel, the Runner's own) is
    // kept and the next start never spawns.
    active.stopReason = null;
    output.unknownServers = [];
    output.result = null;
    output.lastStderr = '';
    output.sessionId = null;
    this.harnessProcess.report({
      report,
      output,
      entry: {
        kind: 'system',
        message: `The harness loaded MCP servers this session is not given (${unknown.join(', ')}): starting it again with them hidden`,
        nested: false,
      },
    });
    return this.runAttempt(attempt, restartsLeft - 1);
  }
}
