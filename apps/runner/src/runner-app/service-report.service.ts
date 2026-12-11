import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BehaviorSubject, distinctUntilChanged, map, skip, type Subscription } from 'rxjs';
import { CoalesceUtils } from '../common/utils/coalesce.utils';
import { JsonUtils } from '../common/utils/json.utils';
import type { ServiceReport } from '../service/service.types';
import { serviceReportSchema } from '../service/service.validators';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { RunnerCli } from './runner-cli/runner-cli.port';
import { SERVICE_OPTIONS } from '../service/service.constants';
import {
  SERVICE_ARGUMENT,
  SERVICE_VERBS,
  SERVICE_COMMAND_TIMEOUT_MS,
  SERVICE_READ_EVERY_MS,
} from './runner-app.constants';

// The Runner's service and pairing as `tillerly-runner service status --json` says them (D157): read
// at the start, after each command of the app, each time the Runner comes or goes on its socket, and
// every minute — not more: each read starts a Node. Its standard output's last line is the report,
// whatever it warned of on the other; a read that fails keeps the last one.
@Injectable()
export class ServiceReportService implements OnApplicationBootstrap, OnApplicationShutdown {
  readonly report = new BehaviorSubject<ServiceReport | null>(null);
  private timer: NodeJS.Timeout | null = null;
  private subscription: Subscription | null = null;
  // One read at a time: asked while one runs, it reads once more after it, so an older read never
  // lands after a newer one.
  readonly refresh: () => Promise<void>;

  constructor(
    private readonly cli: RunnerCli,
    private readonly socket: RunnerSocket,
    private readonly json: JsonUtils,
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
    const printed = await this.cli.printed(
      [SERVICE_ARGUMENT, SERVICE_VERBS.status, SERVICE_OPTIONS.json],
      SERVICE_COMMAND_TIMEOUT_MS,
    );
    const read = this.json.parseText({
      text: printed.trim().split('\n').at(-1) ?? null,
      schema: serviceReportSchema,
    });
    this.report.next(read ?? this.report.value);
  }
}
