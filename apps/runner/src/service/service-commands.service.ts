import { Inject, Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../common/assert';
import { JsonFileService } from '../common/json-file.service';
import type { RunnerConfig, RunnerHost } from '../config/config.interface';
import { credentialsPathOf } from '../config/runner-config';
import { RUNNER_CONFIG, RUNNER_HOST } from '../config/config.constants';
import type { RunnerCredentials } from '../control-plane/control-plane.types';
import { runnerCredentialsSchema } from '../control-plane/control-plane.validators';
import { ServiceManager } from './service-manager.port';
import { ServiceManagers } from './service-managers';
import { DATA_DIR_VARIABLE } from './service.constants';
import type { ServiceRequest, ServiceState, ServiceUnit } from './service.interface';
import type { ServiceCommand } from './service.types';
import { ServiceControlUtils } from './utils/service-control.utils';
import { ServiceEnvironmentUtils } from './utils/service-environment.utils';
import { ServiceFileUtils } from './utils/service-file.utils';
import { ServiceInstallUtils } from './utils/service-install.utils';
import { ServiceReportUtils } from './utils/service-report.utils';

// The Runner as a service of the user (D78): tillerly-runner service install, uninstall and
// status, start, stop and restart of the service installed (D157: a stop lasts until start, at
// login too), and env, which changes the variables it records, each answering the lines it
// prints — status --json one line, what the Runner app reads. One service per user, for a Runner
// paired already; it records a few variables and those --env
// names. It starts no Runner itself: the service does, with --service.
@Injectable()
export class ServiceCommandsService {
  private readonly commands: Readonly<
    Record<ServiceCommand, (request: ServiceRequest) => Promise<string[]>>
  > = {
    install: (request) => this.install(request.env),
    uninstall: () => this.uninstall(),
    status: (request) => this.statuses[`${request.json}`](),
    start: () => this.start(),
    stop: () => this.stop(),
    restart: () => this.restart(),
    env: (request) => this.environment(request.set, request.unset),
  };

  // status, in lines for a person or in JSON for the Runner app (--json).
  private readonly statuses: Readonly<Record<`${boolean}`, () => Promise<string[]>>> = {
    false: () => this.status(),
    true: () => this.report(),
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
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
  ) {}

  run(request: ServiceRequest): Promise<string[]> {
    return this.commands[request.command](request);
  }

  // Written for the data directory of this terminal, which it records, and started at once; a service
  // of the Runner's former name (D124) is removed first, so that one Runner holds the pairing.
  private async install(names: readonly string[]): Promise<string[]> {
    const manager = this.manager();
    const credentials = this.credentialsIn(this.config.dataDir);
    assertNoRefusal(
      this.installs.refusalOf(this.installs.factsOf(this.host, names, credentials !== null)),
    );
    await manager.retireFormer();
    await manager.install(this.installs.unitOf(this.host, this.config.dataDir, names));
    return this.reports.installed(await manager.state(), credentials);
  }

  // Its pairing is kept: the Runner runs in a terminal as before. A service of the Runner's former
  // name goes with it.
  private async uninstall(): Promise<string[]> {
    const manager = this.manager();
    const removed = await manager.uninstall();
    const retired = await manager.retireFormer();
    return this.reports.uninstalled(removed || retired);
  }

  private async status(): Promise<string[]> {
    const state = await this.manager().state();
    return this.reports.status(state, this.credentialsOfService(state));
  }

  // One line of JSON: the service, its pairing and the variables the member chose, by their names.
  private async report(): Promise<string[]> {
    const state = await this.manager().state();
    const dataDir = this.dataDirOf(state);
    const report = this.reports.report(state, this.credentialsIn(dataDir), {
      dataDir,
      pairedAt: await this.serviceFiles.modifiedAt(credentialsPathOf(dataDir)),
      variables: this.environments.chosenOf(state.environment),
    });
    return [JSON.stringify(report)];
  }

  // The service written again with its variables changed — each --set given this terminal's value,
  // each --unset left out, the others as recorded —, and started again, as install starts it, unless
  // it is stopped until start.
  private async environment(set: readonly string[], unset: readonly string[]): Promise<string[]> {
    const manager = await this.installedManager();
    assertNoRefusal(this.environments.refusalOf(this.environments.factsOf(this.host, set, unset)));
    const before = await manager.state();
    await this.writes[`${before.enabled}`](
      manager,
      this.environments.unitOf(this.host, before.environment, set, unset),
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
    return this.managers.get(this.host.platform);
  }

  private credentialsIn(dataDir: string): RunnerCredentials | null {
    return this.files.read(credentialsPathOf(dataDir), runnerCredentialsSchema);
  }
}
