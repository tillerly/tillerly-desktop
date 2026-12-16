import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { OLDEST_RUNNER_PROTOCOL } from '../runners.constants';
import { RunnerTooOld } from '../runners.errors';
import type { RunnerRecord } from '../runners.interface';

// Which version of the channel a Runner speaks that the API works with (D117, D137): the oldest it
// names and every one after. One rule, read twice — the refusal of a hello, and Settings › This machine's
// word for a Runner it refused.
@Injectable()
export class RunnerProtocolUtils {
  isAccepted(protocolVersion: number): boolean {
    return protocolVersion >= OLDEST_RUNNER_PROTOCOL;
  }

  refusalOf(protocolVersion: number): DomainError | null {
    return this.isAccepted(protocolVersion) ? null : new RunnerTooOld();
  }

  // A Runner whose last hello was refused for its version; none before its first hello.
  isOutdated({ protocolVersion }: RunnerRecord): boolean {
    return protocolVersion !== null && !this.isAccepted(protocolVersion);
  }
}
