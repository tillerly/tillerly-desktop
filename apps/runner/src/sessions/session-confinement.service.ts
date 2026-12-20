import { Inject, Injectable } from '@nestjs/common';
import { homedir, userInfo } from 'node:os';
import { assertNoRefusal } from '../common/assert';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { PERMISSION_CONNECT_HOLD_MS } from '../egress/egress.constants';
import { EgressService } from '../egress/egress.service';
import { CloneRemotesUtils } from '../projects/utils/clone-remotes.utils';
import type { RunFailure } from '../protocol/runs/runs.interface';
import { CLOUD_METADATA_NAMES, CODE_HOST_NAMES } from '../protocol/sandbox/never-reached.constants';
import type { SandboxReport } from '../protocol/sandbox/sandbox.types';
import { SandboxPlaceService } from './sandbox-place.service';
import type {
  PreparedOutcome,
  SessionConfinement,
  SessionConfinementInput,
} from './sessions.interface';
import { RunSandboxUtils } from './utils/run-sandbox.utils';
import { WorkingFolderLinksUtils } from './utils/working-folder-links.utils';

// What confines a session on this machine (D193): its network through a proxy of the Runner's, opened
// before its harness and closed after it (D133), its refusals lines of the log and what it counted
// the run's; the hosts it never reaches, its job's, the code hosts, the clouds' metadata and its clones'
// remotes' — the job can only add to them (D176) —; its sandbox and its one table of rules; and the three refusals before
// its harness: a folder given beside its working folder that its rules protect, a link of its working
// folders that lands on what it may not read, and its harness's own state importing files outside them.
@Injectable()
export class SessionConfinementService {
  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly egress: EgressService,
    private readonly cloneRemotes: CloneRemotesUtils,
    private readonly sandboxes: RunSandboxUtils,
    private readonly places: SandboxPlaceService,
    private readonly links: WorkingFolderLinksUtils,
  ) {}

  // Confines the session, hands `start` its confinement, and closes its proxy once `start` is over,
  // refused or not: what its harness failed with, and what its proxy counted.
  async within(
    input: SessionConfinementInput,
    start: (confined: SessionConfinement) => Promise<RunFailure | null>,
  ): Promise<PreparedOutcome> {
    const { job, grants } = input;
    const unreachableHosts = Array.from(
      new Set(
        job.unreachableHosts.concat(
          CODE_HOST_NAMES,
          CLOUD_METADATA_NAMES,
          await this.cloneRemotes.hostsOf(input.area.clones),
        ),
      ),
    );
    const egress = await this.egress.open({
      runId: job.runId,
      mode: this.sandboxes.modeOf(job.policy),
      unreachableHosts,
      allowedDestinations: job.memberPolicy.destinations,
      onRefused: input.tell,
      asking: {
        asks: grants.asks,
        holdMs: PERMISSION_CONNECT_HOLD_MS,
        ask: grants.askDestination,
      },
    });
    let failure: RunFailure | null;
    let sandbox: SandboxReport;
    try {
      failure = await start(await this.confined(input, unreachableHosts, egress.port));
    } finally {
      sandbox = await this.egress.close(job.runId);
    }
    return { failure, sandbox };
  }

  // The sandbox its policy asks, its network through the proxy at proxyPort, once no refusal holds.
  private async confined(
    { job, area, adapter, tmpDir, grants }: SessionConfinementInput,
    unreachableHosts: readonly string[],
    proxyPort: number | null,
  ): Promise<SessionConfinement> {
    const { place, machine } = await this.places.of({
      area,
      adapter,
      tmpDir,
      unreachableHosts,
      proxyPort,
      outsideCommands: grants.outsideCommands,
    });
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
        machineLinkAllow: machine.linkAllow,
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
    return { sandbox, denials, machineVariables: machine.variables };
  }
}
