import { Injectable } from '@nestjs/common';
import { ErrorUtils } from '../../../common/utils/error.utils';
import { VendorError } from '../../../connectors/connectors.errors';
import { BUILD_SYNC_RATE_LIMITED } from '../builds.constants';
import type { IsolatedBuildWork } from '../builds.interface';

// The build sync reads one ticket's builds at a time, and fails in two ways. For the owner as a
// whole: the provider refused the credential, or its rate limit is reached; every other ticket would
// meet it too, so the owner's tick ends. One ticket: a repository the credential does not read, a 5xx,
// an answer that does not parse; it is logged and the others go on.
@Injectable()
export class BuildSyncFailureUtils {
  constructor(private readonly errors: ErrorUtils) {}

  endsTick(error: unknown, refusedStatuses: readonly number[]): boolean {
    return (
      error instanceof VendorError &&
      (error.status === BUILD_SYNC_RATE_LIMITED || refusedStatuses.includes(error.status ?? 0))
    );
  }

  // Runs one ticket's share: a failure of its own goes to `skipped`, with its cause, and the tick goes
  // on; a failure of the owner as a whole is thrown on.
  async isolate({ work, skipped, refusedStatuses }: IsolatedBuildWork): Promise<void> {
    try {
      await work();
    } catch (error) {
      if (this.endsTick(error, refusedStatuses)) {
        throw error;
      }
      skipped(this.errors.messageOf(error));
    }
  }
}
