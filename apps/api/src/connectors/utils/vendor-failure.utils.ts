import { Injectable } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import { VendorError } from '../connectors.errors';
import type { IsolatedWork } from '../connectors.interface';

// The loops that read a vendor for many repositories, tickets or pull requests — the pull request
// watch (a code host), the answer listener (a tracker) — fail in two ways. The vendor as a whole: no
// credential, an expired one, its API not reachable (a VendorError with no status), the credential
// refused (401); every item would meet it too, so the organization's share of the tick ends in
// silence and the Connectors page says why. One item: a 403 or a 404 on it, an answer that does not
// parse, a write that fails; it is logged and the others go on.
@Injectable()
export class VendorFailureUtils {
  constructor(private readonly errors: ErrorUtils) {}

  // The vendor cannot be read at all.
  endsTick(error: unknown): boolean {
    return error instanceof VendorError && (error.status === undefined || error.status === 401);
  }

  // What a failure that ended a tick or an organization's share of it is logged with: nothing for the
  // vendor as a whole.
  causeOf(error: unknown): string | null {
    return this.endsTick(error) ? null : this.errors.messageOf(error);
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
}
