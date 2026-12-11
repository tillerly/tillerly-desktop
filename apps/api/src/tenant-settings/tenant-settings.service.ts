import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound } from '../common/assert';
import type { TenantRef } from '../tenancy/tenancy.interface';
import { TenantSettingsNotFound } from './tenant-settings.errors';
import { TenantSettingsRepository } from './tenant-settings.repository';
import type { UpdateTenantSettingsBody, TenantSettingsView } from './tenant-settings.types';

// What holds for everyone in a tenant (D119): read by every member, changed by an organization
// admin or a personal tenant's owner, and made with the tenant — by the platform, the development
// seed, a person's own tenant and an organization registered.
@Injectable()
export class TenantSettingsService {
  constructor(private readonly settings: TenantSettingsRepository) {}

  async of(tenant: TenantRef): Promise<TenantSettingsView> {
    return assertFound(await this.settings.find(tenant), () => new TenantSettingsNotFound());
  }

  async update(tenant: TenantRef, body: UpdateTenantSettingsBody): Promise<TenantSettingsView> {
    assertAffected(await this.settings.update(tenant, body), () => new TenantSettingsNotFound());
    return this.of(tenant);
  }

  // In the transaction open in the call, when there is one: the tenant's row is made with it.
  async ensureFor(tenantId: string): Promise<void> {
    await this.settings.ensure(tenantId);
  }
}
