import { Inject, Injectable } from '@nestjs/common';
import { join } from 'node:path';
import type { ExecResult } from '../../common/common.interface';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import { ProcessUtils } from '../../common/utils/process.utils';
import type { RunnerHost } from '../../config/config.interface';
import { RUNNER_HOST } from '../../config/config.constants';
import { ServiceManager } from '../service-manager.port';
import { SERVICE_IDENTITY, SERVICE_MANAGER_ENVIRONMENT } from '../service.constants';
import { ServiceManagerFailed } from '../service.errors';
import type { ServiceIdentity, ServiceState, ServiceUnit } from '../service.interface';
import { ServiceFileUtils } from '../utils/service-file.utils';
import { SystemdUnitUtils } from '../utils/systemd-unit.utils';
import { LINGER_DIR, SYSTEMD_LOGS, SYSTEMD_USER_DIR } from './systemd.constants';

// A service on Linux (D78): a unit of systemd --user, in ~/.config/systemd/user, its output in
// the journal — the Runner's or the API's, by the identity its module provides. Stopped until
// start (D157), it is disabled and stopped: not started at login either. It runs while its user is
// logged in, unless lingering is on — which install leaves as
// it is, and status says. systemctl is given only SERVICE_MANAGER_ENVIRONMENT of the terminal's
// variables, its user's bus among them.
@Injectable()
export class SystemdServiceManager extends ServiceManager {
  readonly platform = 'linux';

  constructor(
    private readonly processes: ProcessUtils,
    private readonly environments: EnvironmentUtils,
    private readonly files: ServiceFileUtils,
    private readonly units: SystemdUnitUtils,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
    @Inject(SERVICE_IDENTITY) private readonly identity: ServiceIdentity,
  ) {
    super();
  }

  async install(unit: ServiceUnit): Promise<void> {
    await this.write(unit);
    await this.required(['enable', this.identity.unit]);
    await this.required(['restart', this.identity.unit]);
  }

  // Its unit only, which systemd reads again: it starts nothing.
  async write(unit: ServiceUnit): Promise<void> {
    await this.files.write(this.file, this.units.render(unit, this.identity));
    await this.required(['daemon-reload']);
  }

  uninstall(): Promise<boolean> {
    return this.remove(this.identity.unit);
  }

  async start(): Promise<void> {
    await this.required(['enable', '--now', this.identity.unit]);
  }

  async stop(): Promise<void> {
    await this.required(['disable', '--now', this.identity.unit]);
  }

  async restart(): Promise<void> {
    await this.required(['enable', this.identity.unit]);
    await this.required(['restart', this.identity.unit]);
  }

  // Only the Runner of development has a former name (D124): the others have nothing to retire.
  retireFormer(): Promise<boolean> {
    const former = this.identity.former;
    return former === null ? Promise.resolve(false) : this.remove(former.unit);
  }

  async state(): Promise<ServiceState> {
    const active = await this.systemctl(['is-active', this.identity.unit]);
    const enabled = await this.systemctl(['is-enabled', this.identity.unit]);
    return {
      installed: await this.files.exists(this.file),
      enabled: enabled.stdout.trim() === 'enabled',
      running: active.stdout.trim() === 'active',
      file: this.file,
      logs: `${SYSTEMD_LOGS} ${this.identity.unit}`,
      environment: this.units.environmentOf(this.files.read(this.file) ?? ''),
      lingering: await this.files.exists(join(LINGER_DIR, this.host.user)),
      former: await this.formerInstalled(),
    };
  }

  private formerInstalled(): Promise<boolean> {
    const former = this.identity.former;
    return former === null ? Promise.resolve(false) : this.files.exists(this.fileOf(former.unit));
  }

  // Disables and stops a unit, removes it and tells systemd: whether there was one.
  private async remove(unitName: string): Promise<boolean> {
    await this.systemctl(['disable', '--now', unitName]);
    const removed = await this.files.remove(this.fileOf(unitName));
    await this.systemctl(['daemon-reload']);
    return removed;
  }

  // A command of install, which fails it when systemctl refuses.
  private async required(args: string[]): Promise<ExecResult> {
    const result = await this.systemctl(args);
    if (result.code !== 0) {
      throw new ServiceManagerFailed(`systemctl --user ${args.join(' ')}`, result.stderr);
    }
    return result;
  }

  private systemctl(args: string[]): Promise<ExecResult> {
    return this.processes.execFile({
      file: 'systemctl',
      args: ['--user'].concat(args),
      env: this.environments.only(this.host.environment, SERVICE_MANAGER_ENVIRONMENT),
    });
  }

  private get file(): string {
    return this.fileOf(this.identity.unit);
  }

  private fileOf(unitName: string): string {
    return join(this.host.homeDir, SYSTEMD_USER_DIR.join('/'), unitName);
  }
}
