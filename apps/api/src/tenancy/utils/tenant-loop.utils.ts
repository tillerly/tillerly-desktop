import { Injectable } from '@nestjs/common';
import type { TenantRef } from '../tenancy.interface';
import type { TenantFailure, TenantWork } from '../tenancy.types';

// A background loop's work, once per organization that has some, one after the other:
// the loop asks its repository which organizations have work for it — one indexed query, as long as
// the work and never as long as the list of organizations — and every read of the work is of that
// organization. One organization that fails is reported, and the next still runs.
@Injectable()
export class TenantLoopUtils {
  async each<T extends TenantRef>(
    tenants: readonly T[],
    work: TenantWork<T>,
    failed: TenantFailure<T>,
  ): Promise<void> {
    for (const tenant of tenants) {
      await work(tenant).catch((error: unknown) => failed(error, tenant));
    }
  }
}
