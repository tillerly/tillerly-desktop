import { Injectable } from '@nestjs/common';
import type { WorkTenant } from '../../protocol/tenants/tenants.types';

// Whose work a job is, as the Runner's log says it (D175): its tenant's name, after its run; a job
// of an older API names none.
@Injectable()
export class JobTenantUtils {
  ofJob(tenant: WorkTenant | null): string {
    return tenant === null ? '' : ` (${tenant.name})`;
  }
}
