import { Inject, Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../../common/assert';
import type { DomainError } from '../../common/domain-error';
import { RUNNER_CONFIG, RUNNER_HOST } from '../../config/config.constants';
import type { RunnerConfig, RunnerHost } from '../../config/config.interface';
import { ServiceManager } from '../service-manager.port';
import { ServiceManagers } from '../service-managers';
import { ServiceControlUtils } from '../utils/service-control.utils';
import { ServiceInstallUtils } from '../utils/service-install.utils';
import { API_SERVICE_PATHS } from './api-service.constants';
import { ApiServiceOutsideApplication } from './api-service.errors';
import type { ApiInstallRule, ApiReportFacts, ApiServicePaths } from './api-service.interface';
import type { ApiArguments, ApiCommand } from './api-service.types';
import { ApiFilesUtils } from './utils/api-files.utils';
import { ApiReportUtils } from './utils/api-report.utils';

// The application's API's service of the user: tillerly-runner api install, uninstall,
// status [--json], start, stop and restart — what Tillerly Desktop runs, beside the Runner's
// service. Installed from the application only: its program is the application's binary as Node on the
// Runner's bundle, given api --service (on Linux the AppImage given --api-service), its only
// variables PATH and LANG when set, Electron's, and the application's folder (TILLERLY_DATA_DIR).
@Injectable()
export class ApiCommandsService {
  private readonly commands: Readonly<Record<ApiCommand, (json: boolean) => Promise<string[]>>> = {
    install: () => this.install(),
    uninstall: () => this.uninstall(),
    status: (json) => this.statuses[`${json}`](),
    start: () => this.start(),
    stop: () => this.stop(),
    restart: () => this.restart(),
  };

  // status, in lines for a person or in JSON for the application (--json).
  private readonly statuses: Readonly<Record<`${boolean}`, () => Promise<string[]>>> = {
    false: async () => this.reports.status(await this.facts(this.manager())),
    true: async () => [JSON.stringify(this.reports.report(await this.facts(this.manager())))],
  };

  // The API's service is the application's: development runs the API with npm run dev.
  private readonly installRules: readonly ApiInstallRule[] = [
    {
      holds: (edition) => edition === 'application',
      refusal: () => new ApiServiceOutsideApplication(),
    },
  ];

  constructor(
    private readonly managers: ServiceManagers,
    private readonly installs: ServiceInstallUtils,
    private readonly controls: ServiceControlUtils,
    private readonly reports: ApiReportUtils,
    private readonly files: ApiFilesUtils,
    @Inject(API_SERVICE_PATHS) private readonly paths: ApiServicePaths,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
  ) {}

  run(request: ApiArguments): Promise<string[]> {
    return this.commands[request.positionals[1]](request.json);
  }

  private async install(): Promise<string[]> {
    assertNoRefusal(this.refusalOf());
    const manager = this.manager();
    await manager.install(this.installs.unitOf(this.host, this.config.dataDir, []));
    return this.reports.installed(await this.facts(manager));
  }

  // Its data stays in the application's folder: the cluster, the backups, endpoint.json.
  private async uninstall(): Promise<string[]> {
    return this.reports.uninstalled(await this.manager().uninstall());
  }

  private async start(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.start();
    return this.reports.started(await this.facts(manager));
  }

  private async stop(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.stop();
    return this.reports.stopped();
  }

  private async restart(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.restart();
    return this.reports.restarted(await this.facts(manager));
  }

  private refusalOf(): DomainError | null {
    return this.installRules.find((rule) => !rule.holds(this.config.edition))?.refusal() ?? null;
  }

  private async facts(manager: ServiceManager): Promise<ApiReportFacts> {
    return {
      state: await manager.state(),
      endpoint: this.files.endpoint(this.paths),
      failure: this.files.failure(this.paths),
      waiting: this.files.waiting(this.paths),
    };
  }

  private async installedManager(): Promise<ServiceManager> {
    const manager = this.manager();
    assertNoRefusal(this.controls.refusalOf(await manager.state()));
    return manager;
  }

  private manager(): ServiceManager {
    return this.managers.get(this.host.platform);
  }
}
