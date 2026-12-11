import type { TenantRef } from '../tenancy/tenancy.interface';
import type { TenantKind } from './tenants.types';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';

// The tenants (D174): whom every row of the work belongs to. Its writes run in the transaction open
// in the call: a tenant is made with what it is — an organization, a person's member and settings.
export abstract class TenantRepository {
  // A new tenant of that kind, its id made here.
  abstract create(kind: TenantKind): Promise<TenantRef>;

  // The tenant of that id, made when no row has it: the development seed's organization.
  abstract ensure(tenant: TenantRef, kind: TenantKind): Promise<void>;

  // When the tenant was made — an organization's when it was made (the migration of the tenants kept
  // it), a person's own with them —; null for none.
  abstract createdAt(tenant: TenantRef): Promise<string | null>;

  // The tenant as a person's Runner names it: its id and its name; null for none.
  abstract workTenantOf(tenant: TenantRef): Promise<WorkTenant | null>;
}
