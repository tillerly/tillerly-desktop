import { Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../common/assert';
import { BehaviorSubject } from 'rxjs';
import { RunnerCli } from './runner-cli/runner-cli.port';
import { SERVICE_ARGUMENT, SERVICE_COMMAND_TIMEOUT_MS } from './runner-app.constants';
import type { AppFailure, CommandResult } from './runner-app.interface';
import type { AppBusy } from './runner-app.types';
import { ServiceReportService } from './service-report.service';
import { RunnerCommandUtils } from './utils/runner-command.utils';

// The commands the Runner app runs, one at a time (D157): the phase said while one runs —
// Stopping…, Updating… —, its failure kept for the window (what it said, and the command a member runs
// to try it), and the service read again before the phase is cleared, so the state never flickers
// back.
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
    private readonly cli: RunnerCli,
    private readonly reports: ServiceReportService,
    private readonly commands: RunnerCommandUtils,
  ) {}

  // A command of the Runner's service (tillerly-runner service <args>), the variables given set: true
  // when it did it.
  async service(
    busy: AppBusy,
    args: readonly string[],
    given: Readonly<Record<string, string>> = {},
  ): Promise<boolean> {
    const command = [SERVICE_ARGUMENT].concat(args);
    const result = await this.during(busy, () =>
      this.cli.run(command, given, SERVICE_COMMAND_TIMEOUT_MS),
    );
    return this.said(result, this.commands.runnerSaid(command));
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

  // Keeps a result's failure, if it is one: true when it did what it was asked.
  said(result: CommandResult, command: string | null): boolean {
    this.failure.next(this.failures[`${result.ok}`](result, command));
    return result.ok;
  }
}
