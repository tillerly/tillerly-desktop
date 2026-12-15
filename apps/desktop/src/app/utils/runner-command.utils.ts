import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { RunnerAppBusy } from '../runner-app.errors';
import type { AppBusy } from '../runner-app.types';
import { RUNNER_BIN } from '@tillerly/runner/protocol/runners/runners.constants';

// The commands the Runner app runs, as it runs them and as a member types them to try one that failed:
// one list of arguments, said from it.
@Injectable()
export class RunnerCommandUtils {
  // What a command is refused on while another runs: one at a time.
  busyRefusalOf(busy: AppBusy | null): DomainError | null {
    return busy && new RunnerAppBusy(busy);
  }

  // The Runner's command, as a member types it.
  runnerSaid(args: readonly string[]): string {
    return [RUNNER_BIN].concat(args).join(' ');
  }
}
