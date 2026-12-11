import { BusyError } from '../common/domain-error';
import { BUSY_RETRY_AFTER_SECONDS } from './prisma.constants';

// A transaction PostgreSQL refused for a conflict with others every time it ran (D122): others
// were writing the same rows at that instant, and the same request passes when asked again.
export class BusyTryAgain extends BusyError {
  readonly code = 'BUSY_TRY_AGAIN';
  readonly retryAfterSeconds = BUSY_RETRY_AFTER_SECONDS;

  constructor() {
    super('The service is busy with the same data: try again in a moment.');
  }
}
