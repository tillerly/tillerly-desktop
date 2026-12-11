import { Inject, Injectable } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ExecResult } from '../../common/common.interface';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import { JsonUtils } from '../../common/utils/json.utils';
import { PauseUtils } from '../../common/utils/pause.utils';
import { ProcessUtils } from '../../common/utils/process.utils';
import type { RunnerHost } from '../../config/config.interface';
import { RUNNER_HOST } from '../../config/config.constants';
import { ServiceManager } from '../service-manager.port';
import { SERVICE_IDENTITY, SERVICE_MANAGER_ENVIRONMENT } from '../service.constants';
import { ServiceManagerFailed } from '../service.errors';
import type { ServiceIdentity, ServiceState, ServiceUnit } from '../service.interface';
import { LaunchdPlistUtils } from '../utils/launchd-plist.utils';
import { ServiceFileUtils } from '../utils/service-file.utils';
import {
  BOOTSTRAP_ATTEMPTS,
  BOOTSTRAP_RETRY_MS,
  LAUNCH_AGENTS_DIR,
  LAUNCHD_DISABLED_STATES,
  LAUNCHD_RUNNING,
  STARTED_ATTEMPTS,
  STARTED_RETRY_MS,
  STOPPED_ATTEMPTS,
  STOPPED_RETRY_MS,
} from './launchd.constants';
import { launchdPlistSchema } from './launchd.validators';

// A service on macOS (D78): a launchd agent of the user's login session (gui/<uid>), its file in
// ~/Library/LaunchAgents, its output in its identity's log under ~/Library/Logs, which Console.app
// shows — the Runner's or the API's, by the identity its module provides. Over SSH there is no such
// session, and launchctl says so. Stopped until start (D157), it is booted out and disabled:
// launchd keeps that over a restart of the machine, and bootstraps it again only once enabled.
// launchctl and plutil are given only SERVICE_MANAGER_ENVIRONMENT of the terminal's variables.
@Injectable()
export class LaunchdServiceManager extends ServiceManager {
  readonly platform = 'darwin';

  constructor(
    private readonly processes: ProcessUtils,
    private readonly environments: EnvironmentUtils,
    private readonly pause: PauseUtils,
    private readonly json: JsonUtils,
    private readonly files: ServiceFileUtils,
    private readonly plists: LaunchdPlistUtils,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
    @Inject(SERVICE_IDENTITY) private readonly identity: ServiceIdentity,
  ) {
    super();
  }

  async install(unit: ServiceUnit): Promise<void> {
    await this.write(unit);
    await this.run('launchctl', ['bootout', this.target]);
    await this.run('launchctl', ['enable', this.target]);
    await this.bootstrap();
    await this.untilRunning();
  }

  // Its file only: booted out, launchd reads it when start bootstraps it.
  async write(unit: ServiceUnit): Promise<void> {
    await mkdir(dirname(this.logs), { recursive: true });
    await this.files.write(
      this.file,
      this.plists.render({
        label: this.identity.label,
        unit,
        logs: this.logs,
        installCommand: this.identity.installCommand,
      }),
    );
  }

  // Loaded — it may have ended, not paired —, kickstart starts it if it does not run; not loaded, it
  // is bootstrapped.
  async start(): Promise<void> {
    await this.run('launchctl', ['enable', this.target]);
    await this.startedWith(['kickstart', this.target]);
  }

  // bootout returns while the Runner still stops its sessions: stop returns once launchd let it go,
  // so that a start right after it finds it gone.
  async stop(): Promise<void> {
    await this.run('launchctl', ['disable', this.target]);
    await this.run('launchctl', ['bootout', this.target]);
    await this.untilGone();
  }

  // kickstart -k stops the process it runs, then starts it.
  async restart(): Promise<void> {
    await this.run('launchctl', ['enable', this.target]);
    await this.startedWith(['kickstart', '-k', this.target]);
  }

  uninstall(): Promise<boolean> {
    return this.remove(this.identity.label);
  }

  // Only the Runner of development has a former name (D124): the others have nothing to retire.
  retireFormer(): Promise<boolean> {
    const former = this.identity.former;
    return former === null ? Promise.resolve(false) : this.remove(former.label);
  }

  async state(): Promise<ServiceState> {
    return {
      installed: await this.files.exists(this.file),
      enabled: await this.enabled(),
      running: await this.running(),
      file: this.file,
      logs: this.logs,
      environment: await this.environment(),
      lingering: null,
      former: await this.formerInstalled(),
    };
  }

  private formerInstalled(): Promise<boolean> {
    const former = this.identity.former;
    return former === null ? Promise.resolve(false) : this.files.exists(this.fileOf(former.label));
  }

  // Boots the service of a label out and removes its file: whether there was one.
  private async remove(label: string): Promise<boolean> {
    await this.run('launchctl', ['bootout', this.targetOf(label)]);
    return this.files.remove(this.fileOf(label));
  }

  // launchd may still be stopping the service it was told to boot out: it is asked again, a few times.
  private async bootstrap(): Promise<void> {
    let result = await this.run('launchctl', ['bootstrap', this.domain, this.file]);
    for (let attempt = 1; result.code !== 0 && attempt < BOOTSTRAP_ATTEMPTS; attempt += 1) {
      await this.pause.for(BOOTSTRAP_RETRY_MS);
      result = await this.run('launchctl', ['bootstrap', this.domain, this.file]);
    }
    if (result.code !== 0) {
      throw new ServiceManagerFailed('launchctl bootstrap', result.stderr);
    }
  }

  // A command that starts the service loaded, else its bootstrap; then the wait until it runs.
  private async startedWith(command: string[]): Promise<void> {
    if (await this.loaded()) {
      await this.run('launchctl', command);
    } else {
      await this.bootstrap();
    }
    await this.untilRunning();
  }

  private async untilGone(): Promise<void> {
    for (let attempt = 0; attempt < STOPPED_ATTEMPTS && (await this.loaded()); attempt += 1) {
      await this.pause.for(STOPPED_RETRY_MS);
    }
  }

  private async loaded(): Promise<boolean> {
    const printed = await this.run('launchctl', ['print', this.target]);
    return printed.code === 0;
  }

  private async enabled(): Promise<boolean> {
    const printed = await this.run('launchctl', ['print-disabled', this.domain]);
    return !this.disabled.test(printed.stdout);
  }

  // launchd starts the Runner a moment after it took the service: what install says next is read once
  // it runs, or once it waited enough — a Runner that ended at once is said not running.
  private async untilRunning(): Promise<void> {
    for (let attempt = 0; attempt < STARTED_ATTEMPTS && !(await this.running()); attempt += 1) {
      await this.pause.for(STARTED_RETRY_MS);
    }
  }

  private async running(): Promise<boolean> {
    const printed = await this.run('launchctl', ['print', this.target]);
    return printed.code === 0 && LAUNCHD_RUNNING.test(printed.stdout);
  }

  // The variables its file states, as plutil reads it; none when there is no file.
  private async environment(): Promise<Record<string, string>> {
    const read = await this.run('plutil', ['-convert', 'json', '-o', '-', this.file]);
    return this.json.parseColumn({
      value: read.code === 0 ? read.stdout : null,
      schema: launchdPlistSchema,
      fallback: { EnvironmentVariables: {} },
    }).EnvironmentVariables;
  }

  private run(file: string, args: string[]): Promise<ExecResult> {
    return this.processes.execFile({
      file,
      args,
      env: this.environments.only(this.host.environment, SERVICE_MANAGER_ENVIRONMENT),
    });
  }

  // print-disabled's line of this service once disabled: its label quoted, its dots literal.
  private get disabled(): RegExp {
    const label = this.identity.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`"${label}"${LAUNCHD_DISABLED_STATES}`);
  }

  private get domain(): string {
    return `gui/${this.host.uid}`;
  }

  private get target(): string {
    return this.targetOf(this.identity.label);
  }

  private get file(): string {
    return this.fileOf(this.identity.label);
  }

  private targetOf(label: string): string {
    return `${this.domain}/${label}`;
  }

  private fileOf(label: string): string {
    return join(this.host.homeDir, LAUNCH_AGENTS_DIR.join('/'), `${label}.plist`);
  }

  private get logs(): string {
    return this.identity.logs.reduce((path, part) => join(path, part), this.host.homeDir);
  }
}
