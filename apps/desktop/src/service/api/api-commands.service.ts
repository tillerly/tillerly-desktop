import { Inject, Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../../common/assert';
import type { DomainError } from '../../common/domain-error';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig, RunnerHost } from '../../config/config.interface';
import { ServiceManager } from '../service-manager.port';
import { ServiceManagers } from '../service-managers';
import { ServiceControlUtils } from '../utils/service-control.utils';
import { ServiceInstallUtils } from '../utils/service-install.utils';
import { API_SERVICE_PATHS } from './api-service.constants';
import { ApiServiceOutsideApplication } from './api-service.errors';
import type { ApiInstallRule, ApiReportFacts, ApiServicePaths } from './api-service.interface';
import type { ApiServiceReport, ApiStep } from './api-service.types';
import { ApiFilesUtils } from './utils/api-files.utils';
import { ApiReportUtils } from './utils/api-report.utils';

// The application's API's service of the user (D184), written and driven by the application beside
// the Runner's (D200): install, start and restart, and the service as it is, read whole. Installed
// from the application only: its program is the application's binary as Node on the API's supervisor
// in its bundles (on Linux the AppImage given --api-service), its only variables PATH and LANG when
// set, Electron's, and the application's folder (TILLERLY_DATA_DIR).
@Injectable()
export class ApiCommandsService {
  private readonly steps: Readonly<Record<ApiStep, (host: RunnerHost) => Promise<string[]>>> = {
    install: (host) => this.install(host),
    start: () => this.start(),
    restart: () => this.restart(),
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
  ) {}

  // A step, the service written from the host given when it is installed.
  run(step: ApiStep, host: RunnerHost): Promise<string[]> {
    return this.steps[step](host);
  }

  // The service, its start and its endpoint.
  async report(): Promise<ApiServiceReport> {
    return this.reports.report(await this.facts(this.manager()));
  }

  private async install(host: RunnerHost): Promise<string[]> {
    assertNoRefusal(this.refusalOf());
    const manager = this.manager();
    await manager.install(this.installs.unitOf(host, this.config.dataDir, []));
    return this.reports.installed(await this.facts(manager));
  }

  private async start(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.start();
    return this.reports.started(await this.facts(manager));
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
    return this.managers.get(this.config.platform);
  }
}
