import { Injectable } from '@nestjs/common';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { PermissionRequestRepository } from './permission-request.repository';
import type { PermissionRequestRecord } from './permission-requests.interface';

// What other modules read of the Permission requests: one still waiting — pending, its run running —,
// by its id: the notification of a request asked is told only then (D158, D161); and how many of a
// member's wait, which the summary of their Runner app counts (D161).
@Injectable()
export class PermissionRequestQueriesService {
  constructor(private readonly requests: PermissionRequestRepository) {}

  pending(tenant: TenantRef, id: string): Promise<PermissionRequestRecord | null> {
    return this.requests.findPending(tenant, id);
  }

  countPending(owner: OwnerRef): Promise<number> {
    return this.requests.countPending(owner);
  }
}
