import { Injectable } from '@nestjs/common';
import type { HarnessRequest } from '@tillerly/runner/protocol/runners/runners.types';
import { RUNNER_READS } from '../harnesses.constants';
import type { HarnessConfigurationChange } from '../harnesses.interface';

// What a change of a harness's configuration asks the member's Runner again: a check and a reading
// of the usage when it changes what the Runner reads (the CLI, the login); nothing for the default
// model, which the Runner never reads.
@Injectable()
export class RunnerAskUtils {
  private readonly again: readonly HarnessRequest[] = ['check', 'usage'];

  requestsOf(change: HarnessConfigurationChange): readonly HarnessRequest[] {
    const readByRunner = RUNNER_READS.some((field) => change[field] !== undefined);
    return readByRunner ? this.again : [];
  }
}
