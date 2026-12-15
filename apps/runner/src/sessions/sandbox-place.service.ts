import { Inject, Injectable } from '@nestjs/common';
import { homedir } from 'node:os';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { MachineSettingsService } from '../machine-settings/machine-settings.service';
import type { SandboxPlaceInput, SandboxPlaceRead } from './sessions.interface';
import { NamedFilesUtils } from './utils/named-files.utils';
import { SessionBusUtils } from './utils/session-bus.utils';
import { WorktreeDenialsUtils } from './utils/worktree-denials.utils';

// What a session's sandbox is built around, on this machine (D193): its working area, what this
// machine says of itself — its settings, read at each job so that a change applies to the next, its
// session bus, the files its sandbox names by their paths — and the Runner's worktrees beside its
// slot's, which it never writes.
@Injectable()
export class SandboxPlaceService {
  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly machineSettings: MachineSettingsService,
    private readonly sessionBus: SessionBusUtils,
    private readonly denials: WorktreeDenialsUtils,
    private readonly namedFiles: NamedFilesUtils,
    private readonly optional: OptionalUtils,
  ) {}

  async of({
    area,
    adapter,
    tmpDir,
    unreachableHosts,
    proxyPort,
    outsideCommands,
  }: SandboxPlaceInput): Promise<SandboxPlaceRead> {
    const machine = this.machineSettings.read();
    return {
      machine,
      place: {
        home: homedir(),
        dataDir: this.config.dataDir,
        writable: area.writable,
        tmpDir,
        // What the machine's settings add.
        machineCaches: machine.caches,
        machineNoRead: machine.noRead,
        sessionBus: this.sessionBus.pathsOf({
          platform: this.config.platform,
          uid: this.config.uid,
          runtimeDir: this.config.environment.XDG_RUNTIME_DIR,
        }),
        harnessNoRead: adapter.homeNoRead,
        clones: area.clones,
        localSecrets: area.localSecrets,
        applicationPaths: this.config.applicationPaths,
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
      },
    };
  }
}
