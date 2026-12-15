import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BehaviorSubject, distinctUntilChanged, map, skip, type Subscription } from 'rxjs';
import { CoalesceUtils } from '../common/utils/coalesce.utils';
import { ErrorUtils } from '../common/utils/error.utils';
import type { ServiceReport } from '../service/service.types';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { SERVICE_READ_EVERY_MS } from './runner-app.constants';
import { ServiceCommands } from './service-commands/service-commands.port';

// The Runner's service and pairing as the application reads them (D157, D200): at the start, after
// each command of the app, each time the Runner comes or goes on its socket, and every minute — each
// read asks launchd or systemd. A read that fails keeps the last one.
@Injectable()
export class ServiceReportService implements OnApplicationBootstrap, OnApplicationShutdown {
  readonly report = new BehaviorSubject<ServiceReport | null>(null);
  private timer: NodeJS.Timeout | null = null;
  private subscription: Subscription | null = null;
  // One read at a time: asked while one runs, it reads once more after it, so an older read never
  // lands after a newer one.
  readonly refresh: () => Promise<void>;

  private readonly logger = new Logger(ServiceReportService.name);

  constructor(
    private readonly services: ServiceCommands,
    private readonly socket: RunnerSocket,
    private readonly errors: ErrorUtils,
    coalesce: CoalesceUtils,
  ) {
    this.refresh = coalesce.coalesced(() => this.read());
  }

  onApplicationBootstrap(): void {
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), SERVICE_READ_EVERY_MS);
    this.subscription = this.socket.status
      .pipe(
        map((status) => status !== null),
        distinctUntilChanged(),
        skip(1),
      )
      .subscribe(() => void this.refresh());
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer ?? undefined);
    this.subscription?.unsubscribe();
  }

  private async read(): Promise<void> {
    const read = await this.services.runnerReport().catch((error: unknown) => {
      this.logger.warn(`The Runner's service was not read: ${this.errors.messageOf(error)}`);
      return this.report.value;
    });
    this.report.next(read);
  }
}
