import { Injectable } from '@nestjs/common';
import { ErrorUtils } from '../../../common/utils/error.utils';
import { CodeHostError } from '../../../connectors/code-hosts/code-hosts.errors';
import type { IsolatedWork } from '../pull-request-sync.interface';

// The loops that read the code host for many repositories and tickets — the pull request sync, the
// review listener — fail in two ways. The code host as a whole: no credential, an expired one, the API
// not reachable (a CodeHostError with no status), the credential refused (401); every repository
// would meet it too, so the tick ends in silence and the Connectors page says why. One repository or
// one pull request: a 403 or a 404 on it, an answer that does not parse, a write that fails; it is
// logged and the others go on.
@Injectable()
export class CodeHostFailureUtils {
  constructor(private readonly errors: ErrorUtils) {}

  endsTick(error: unknown): boolean {
    return error instanceof CodeHostError && (error.status === undefined || error.status === 401);
  }

  // A tick that ended on a failure: the code host as a whole is silent, anything else goes to `logged`.
  tickFailed(error: unknown, logged: (cause: string) => void): void {
    if (!this.endsTick(error)) {
      logged(this.errors.messageOf(error));
    }
  }

  // Runs one repository's or one ticket's share of a tick: a failure of its own goes to `skipped`,
  // with its cause, and the tick goes on; a failure of the code host as a whole is thrown on.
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
