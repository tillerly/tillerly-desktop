import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { distinctUntilChanged, filter, type Subscription } from 'rxjs';
import { ErrorUtils } from '../../common/utils/error.utils';
import { AppPairingService } from '../app-pairing.service';
import { AppSettingsService } from '../app-settings.service';
import { RunnerCommandsService } from '../runner-commands.service';
import { SERVICE_REQUESTS } from '../runner-app.constants';
import { ServiceReportService } from '../service-report.service';
import { AppReadinessService } from './app-readiness.service';
import { WRITE_AGAIN } from './readiness.constants';
import type { Repair } from './readiness.types';
import { ReadinessRulesUtils } from './utils/readiness-rules.utils';

// This machine's Runner repaired (D205), each time its readiness asks it — once per failure, and at Try
// again —: its service and its pairing read again, then what they need done. What a repair could not do
// is kept as a command's failure is, which the failure names.
@Injectable()
export class AppRepairService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  private subscription: Subscription | null = null;

  private readonly repairs: Readonly<Record<Repair, () => Promise<boolean | void>>> = {
    pair: () => this.pairing.tryAgain(),
    pair_anew: () => this.pairing.anew(),
    install: () => this.commands.service('starting', SERVICE_REQUESTS.install),
    write_again: () => this.commands.inTurn('starting', WRITE_AGAIN),
  };

  constructor(
    private readonly readiness: AppReadinessService,
    private readonly reports: ServiceReportService,
    private readonly settings: AppSettingsService,
    private readonly commands: RunnerCommandsService,
    private readonly pairing: AppPairingService,
    private readonly rules: ReadinessRulesUtils,
    private readonly errors: ErrorUtils,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = this.readiness.phase
      .pipe(
        distinctUntilChanged(),
        filter((phase) => phase === 'repairing'),
      )
      .subscribe(() => {
        this.repair().catch((error: unknown) =>
          this.logger.error(`The repair did not run: ${this.errors.messageOf(error)}`),
        );
      });
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  private async repair(): Promise<void> {
    await this.reports.refresh();
    const repair = this.rules.repairOf({
      service: this.reports.report.value,
      controlPlane: this.settings.controlPlane.value,
    });
    this.logger.log(`The Runner does not answer: ${repair}`);
    await this.repairs[repair]();
  }
}
