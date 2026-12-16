import { Inject, Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../common/assert';
import { JsonFileService } from '../common/json-file.service';
import type { RunnerConfig, RunnerHost } from '../config/config.interface';
import { credentialsPathOf, forgottenPathOf } from '../config/runner-config';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerCredentials } from '@tillerly/runner/protocol/control/control.types';
import { runnerCredentialsSchema } from '@tillerly/runner/protocol/control/control.validators';
import { ServiceManager } from './service-manager.port';
import { ServiceManagers } from './service-managers';
import { DATA_DIR_VARIABLE } from './service.constants';
import type { ServiceRequest, ServiceState, ServiceUnit } from './service.interface';
import type { ServiceCommand, ServiceReport } from './service.types';
import { ServiceControlUtils } from './utils/service-control.utils';
import { ServiceEnvironmentUtils } from './utils/service-environment.utils';
import { ServiceFileUtils } from './utils/service-file.utils';
import { ServiceInstallUtils } from './utils/service-install.utils';
import { ServiceReportUtils } from './utils/service-report.utils';

// The Runner as a service of the user (D78), written and driven by the application (D200): install,
// start, stop and restart of the service installed (D157: a stop lasts until start, at login too), and
// env, which changes the variables it records, each answering the lines it says; and the service as
// it is, read whole. One service per user, for a Runner paired already; it records a few variables of
// the host it is written from. It starts no Runner itself: the service does, with --service.
@Injectable()
export class ServiceCommandsService {
  private readonly commands: Readonly<
    Record<ServiceCommand, (request: ServiceRequest) => Promise<string[]>>
  > = {
    install: (request) => this.install(request.host),
    start: () => this.start(),
    stop: () => this.stop(),
    restart: () => this.restart(),
    env: (request) => this.environment(request),
  };

  // env on a service that starts at login writes it and starts it again, as install does; on one
  // stopped until start it writes it only: a stop lasts until start.
  private readonly writes: Readonly<
    Record<`${boolean}`, (manager: ServiceManager, unit: ServiceUnit) => Promise<void>>
  > = {
    true: (manager, unit) => manager.install(unit),
    false: (manager, unit) => manager.write(unit),
  };

  constructor(
    private readonly managers: ServiceManagers,
    private readonly installs: ServiceInstallUtils,
    private readonly controls: ServiceControlUtils,
    private readonly environments: ServiceEnvironmentUtils,
    private readonly reports: ServiceReportUtils,
    private readonly serviceFiles: ServiceFileUtils,
    private readonly files: JsonFileService,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  run(request: ServiceRequest): Promise<string[]> {
    return this.commands[request.command](request);
  }

  // The service, its pairing and the variables the member chose, by their names.
  async report(): Promise<ServiceReport> {
    const state = await this.manager().state();
    const dataDir = this.dataDirOf(state);
    return this.reports.report(state, this.credentialsIn(dataDir), {
      dataDir,
      pairedAt: await this.serviceFiles.modifiedAt(credentialsPathOf(dataDir)),
      pairingForgotten: await this.serviceFiles.exists(forgottenPathOf(credentialsPathOf(dataDir))),
      variables: this.environments.chosenOf(state.environment),
    });
  }

  // Written for the application's data directory, which it records, and started at once; a service
  // of the Runner's former name (D124) is removed first, so that one Runner holds the pairing.
  private async install(host: RunnerHost): Promise<string[]> {
    const manager = this.manager();
    const credentials = this.credentialsIn(this.config.dataDir);
    assertNoRefusal(this.installs.refusalOf(this.installs.factsOf(host, [], credentials !== null)));
    await manager.retireFormer();
    await manager.install(this.installs.unitOf(host, this.config.dataDir, []));
    return this.reports.installed(await manager.state(), credentials);
  }

  // The service written again with its variables changed — each one set given its value, each one
  // unset left out, the others as recorded —, and started again, as install starts it, unless it is
  // stopped until start.
  private async environment(request: ServiceRequest): Promise<string[]> {
    const manager = await this.installedManager();
    assertNoRefusal(
      this.environments.refusalOf(
        this.environments.factsOf(request.host, request.set, request.unset),
      ),
    );
    const before = await manager.state();
    await this.writes[`${before.enabled}`](
      manager,
      this.environments.unitOf(request.host, before.environment, request.set, request.unset),
    );
    const state = await manager.state();
    return this.reports.changed(state, this.credentialsOfService(state));
  }

  private async start(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.start();
    const state = await manager.state();
    return this.reports.started(state, this.credentialsOfService(state));
  }

  private async stop(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.stop();
    return this.reports.stopped();
  }

  private async restart(): Promise<string[]> {
    const manager = await this.installedManager();
    await manager.restart();
    const state = await manager.state();
    return this.reports.restarted(state, this.credentialsOfService(state));
  }

  // The manager of the service installed: start, stop and restart are refused when there is none.
  private async installedManager(): Promise<ServiceManager> {
    const manager = this.manager();
    assertNoRefusal(this.controls.refusalOf(await manager.state()));
    return manager;
  }

  // The pairing said is the one of the data directory the service records.
  private credentialsOfService(state: ServiceState): RunnerCredentials | null {
    return this.credentialsIn(this.dataDirOf(state));
  }

  private dataDirOf(state: ServiceState): string {
    return state.environment[DATA_DIR_VARIABLE] ?? this.config.dataDir;
  }

  private manager(): ServiceManager {
    return this.managers.get(this.config.platform);
  }

  private credentialsIn(dataDir: string): RunnerCredentials | null {
    return this.files.read(credentialsPathOf(dataDir), runnerCredentialsSchema);
  }
}
