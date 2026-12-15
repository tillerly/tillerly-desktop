import { Injectable } from '@nestjs/common';
import type { RunnerStartOptions } from '../../config/config.interface';
import { RunnerPairedElsewhere } from '../control-plane.errors';
import type { RunnerCredentials } from '../../protocol/control/control.types';

// Whether a Runner may start as it was started: paired, a --url naming another control
// plane than its credentials' is refused, rather than dropped. Started with no --url, or not paired,
// it starts.
@Injectable()
export class PairingStartUtils {
  refusalOf(
    credentials: RunnerCredentials | null,
    { url, urlGiven }: RunnerStartOptions,
    credentialsPath: string,
  ): RunnerPairedElsewhere | null {
    return credentials !== null && urlGiven && credentials.url !== url
      ? new RunnerPairedElsewhere(credentials.url, url, credentialsPath)
      : null;
  }
}
