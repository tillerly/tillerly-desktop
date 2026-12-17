import { Injectable } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import { VendorError } from '../connectors.errors';
import type { IsolatedWork } from '../connectors.interface';

// The loops that read a vendor for many repositories, tickets or pull requests — the pull request
// watch (a code host), the answer listener (a tracker) — fail in two ways. The vendor as a whole: no
// credential, an expired one, its API not reachable (a VendorError with no status), the credential
// refused (401); every item read with that credential would meet it too, so that credential's share of
// the tick ends in silence (endingAlone) and the Connectors page says why. One item: a 403 or a 404 on
// it, an answer that does not parse, a write that fails; it is logged and the others go on.
@Injectable()
export class VendorFailureUtils {
  constructor(private readonly errors: ErrorUtils) {}

  // The vendor cannot be read at all.
  endsTick(error: unknown): boolean {
    return error instanceof VendorError && (error.status === undefined || error.status === 401);
  }

  // Runs one item's share of a tick: a failure of its own goes to `skipped`, with its cause, and the
  // tick goes on; a failure of the vendor as a whole is thrown on.
  async isolate({ work, skipped }: IsolatedWork): Promise<void> {
    try {
      await work();
    } catch (error) {
      if (this.endsTick(error)) {
        throw error;
      }
      skipped(this.errors.messageOf(error));
    }
  }

  // Runs the share of a tick one credential reads: the vendor failing as a whole ends that share, in
  // silence, and what other credentials read goes on; any other failure is thrown on.
  async endingAlone(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      if (!this.endsTick(error)) {
        throw error;
      }
    }
  }
}
