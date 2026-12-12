import type { Logger } from '@nestjs/common';
import { PeriodicJob } from '../common/periodic-job';
import type { TenantRef } from './tenancy.interface';

// A background loop that works once per organization with work for it (D192), one after the other:
// the loop asks which organizations have work — one indexed query, as long as the work and never as
// long as the list of organizations — and every read of the work is of that organization. One that
// fails is logged and the next still runs. The job writes the two lines of a failure,
// `<loop>: <cause>` for the tick and `<loop>: <tenantId>: <cause>` for an organization; the loop says
// how a failure reads, and a failure that says nothing (a code host's credential refused, which the
// Connectors page says) is not logged. The tick's clock is read once and handed to both.
export abstract class TenantPeriodicJob<T extends TenantRef = TenantRef> extends PeriodicJob {
  // The loop's name, first in each of its lines: the name of its @Interval.
  protected abstract readonly loopName: string;
  protected abstract readonly logger: Logger;

  // The organizations with work for the loop at `now`.
  protected abstract tenantsWithWork(now: Date): Promise<readonly T[]>;

  // One organization's share of the tick.
  protected abstract runIn(tenant: T, now: Date): Promise<void>;

  // The cause a failure is logged with, or null when it is not logged.
  protected abstract causeOf(error: unknown): string | null;

  protected async runStep(): Promise<void> {
    const now = new Date();
    for (const tenant of await this.tenantsWithWork(now)) {
      await this.runIn(tenant, now).catch((error: unknown) =>
        this.failed(error, `${tenant.tenantId}: `),
      );
    }
  }

  protected onTickFailed(error: unknown): void {
    this.failed(error, '');
  }

  private failed(error: unknown, where: string): void {
    for (const cause of [this.causeOf(error)].filter((each) => each !== null)) {
      this.logger.error(`${this.loopName}: ${where}${cause}`);
    }
  }
}
