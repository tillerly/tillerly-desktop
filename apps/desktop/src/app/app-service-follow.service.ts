import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { filter, firstValueFrom } from 'rxjs';
import { ErrorUtils } from '../common/utils/error.utils';
import type { ServiceReport } from '../service/service.types';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import type { RunnerStatus } from '@tillerly/runner/protocol/control/control.types';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { APP_OPTIONS, SERVICE_REQUESTS } from './runner-app.constants';
import { ServiceCommands } from './service-commands/service-commands.port';
import type { AppOptions } from './runner-app.types';
import { ServiceReportService } from './service-report.service';
import { ServiceFollowUtils } from './utils/service-follow.utils';

// Tillerly Desktop installed and moved: its service runs the binary it had where it was. At the
// application's start, a service installed and paired that does not run is written again — service
// env, no variable changed — with the binary it has now: started again when it starts at login, written
// only when it is stopped until start. A service that runs is left running: its sessions go on, and
// the next start writes it once it stopped. After Restart to update, a service whose Runner says the
// version before is restarted once on the application's new binary.
@Injectable()
export class AppServiceFollowService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AppServiceFollowService.name);

  constructor(
    private readonly reports: ServiceReportService,
    private readonly services: ServiceCommands,
    private readonly socket: RunnerSocket,
    private readonly follows: ServiceFollowUtils,
    private readonly errors: ErrorUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  onApplicationBootstrap(): void {
    void firstValueFrom(
      this.reports.report.pipe(filter((report): report is ServiceReport => report !== null)),
    )
      .then((report) => this.follow(report))
      .catch((error: unknown) =>
        this.logger.warn(`The service was not written again: ${this.errors.messageOf(error)}`),
      );
    void firstValueFrom(
      this.socket.status.pipe(filter((status): status is RunnerStatus => status !== null)),
    )
      .then((status) => this.restart(status))
      .catch((error: unknown) =>
        this.logger.warn(`The service was not restarted: ${this.errors.messageOf(error)}`),
      );
  }

  private async restart(status: RunnerStatus): Promise<void> {
    const restarts = this.follows.restartsOf(
      this.options.packaged,
      status.version,
      this.config.version,
    );
    await Promise.all(restarts.map(() => this.services.runner(SERVICE_REQUESTS.restart)));
  }

  private async follow(report: ServiceReport): Promise<void> {
    const rewrites = this.follows.rewritesOf(this.options.packaged, report);
    await Promise.all(rewrites.map(() => this.services.runner(SERVICE_REQUESTS.rewrite)));
    await Promise.all(rewrites.map(() => this.reports.refresh()));
  }
}
