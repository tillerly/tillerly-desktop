import type { TenantRef } from '../tenancy/tenancy.interface';
import type { LogRetention } from './tenant-settings.interface';
import type { UpdateTenantSettingsBody, TenantSettingsView } from './tenant-settings.types';

// The tenants' settings (D119): one row per tenant, an organization's or a person's own.
export abstract class TenantSettingsRepository {
  // Makes the tenant's row, with the defaults, when it has none — in the transaction open in the
  // call, so that a tenant is made with its row.
  abstract ensure(tenantId: string): Promise<void>;

  abstract find(tenant: TenantRef): Promise<TenantSettingsView | null>;

  // How many rows it changed: none when the tenant has no row.
  abstract update(tenant: TenantRef, body: UpdateTenantSettingsBody): Promise<number>;

  // Every tenant's log retention.
  abstract logRetentions(): Promise<LogRetention[]>;
}
