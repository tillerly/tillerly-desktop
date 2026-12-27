import { Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../common/assert';
import { BehaviorSubject } from 'rxjs';
import type { AppFailure, CommandResult, RunnerServiceRequest } from './runner-app.interface';
import type { AppBusy } from './runner-app.types';
import { ServiceCommands } from './service-commands/service-commands.port';
import { ServiceReportService } from './service-report.service';
import { RunnerCommandUtils } from './utils/runner-command.utils';

// The commands the application runs, one at a time (D157): the phase said while one runs —
// Stopping…, Updating… —, its failure kept for the window (what it said, and, for the Runner's
// pairing, the command a member runs to try it), and the service read again before the phase is
// cleared, so the state never flickers back.
@Injectable()
export class RunnerCommandsService {
  readonly busy = new BehaviorSubject<AppBusy | null>(null);
  readonly failure = new BehaviorSubject<AppFailure | null>(null);

  // A command's failure, or none when it did what it was asked.
  private readonly failures: Readonly<
    Record<`${boolean}`, (result: CommandResult, command: string | null) => AppFailure | null>
  > = {
    true: () => null,
    false: (result, command) => ({ said: result.said, command }),
  };

  constructor(
    private readonly services: ServiceCommands,
    private readonly reports: ServiceReportService,
    private readonly commands: RunnerCommandUtils,
  ) {}

  // A command of the Runner's service, written by the application itself (D200): true when it did
  // it. Its failure says what it said, and no command to try: there is none in a terminal.
  service(busy: AppBusy, request: RunnerServiceRequest): Promise<boolean> {
    return this.inTurn(busy, [request]);
  }

  // Commands of the service one after the other under one phase, the first refused ending them: whether
  // each did it.
  async inTurn(busy: AppBusy, requests: readonly RunnerServiceRequest[]): Promise<boolean> {
    const result = await this.during(busy, () =>
      requests.reduce<Promise<CommandResult>>(
        async (before, request) => {
          const last = await before;
          return last.ok ? this.services.runner(request) : last;
        },
        Promise.resolve({ ok: true, said: '' }),
      ),
    );
    return this.keepOutcome(result, null);
  }

  // A task under its phase, refused while another runs: the failure of the one before cleared at its
  // start.
  async during<T>(busy: AppBusy, task: () => Promise<T>): Promise<T> {
    assertNoRefusal(this.commands.busyRefusalOf(this.busy.value));
    this.busy.next(busy);
    this.failure.next(null);
    try {
      return await task();
    } finally {
      await this.reports.refresh();
      this.busy.next(null);
    }
  }

  // The phase of the task under way, changed while it runs.
  now(busy: AppBusy): void {
    this.busy.next(busy);
  }

  // Keeps a result's failure, if it is one, as the last one: true when it did what it was asked.
  keepOutcome(result: CommandResult, command: string | null): boolean {
    this.failure.next(this.failures[`${result.ok}`](result, command));
    return result.ok;
  }
}
