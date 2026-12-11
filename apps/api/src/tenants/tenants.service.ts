import { Injectable } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { MembersService } from '../members/members.service';
import { TenantSettingsService } from '../tenant-settings/tenant-settings.service';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { TenantRepository } from './tenant.repository';
import { TENANT_KIND } from './tenants.constants';
import { TenantNotFound } from './tenants.errors';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';

// What a tenant is made with (D174): an organization's, its organization (OrganizationsService);
// a person's own, their member with no role and its settings, in the transaction open in the call —
// the user's own (an invitation's join, a registration), so that PostgreSQL finds every user but a
// super admin with their tenant at commit (users_have_a_personal_tenant).
@Injectable()
export class TenantsService {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly members: MembersService,
    private readonly settings: TenantSettingsService,
  ) {}

  // An organization's tenant, its organization made by the caller with its id.
  async createOrganization(): Promise<TenantRef> {
    return this.tenants.create(TENANT_KIND.organization);
  }

  // The development seed's organization's tenant, of its fixed id.
  async ensureOrganization(tenant: TenantRef): Promise<void> {
    await this.tenants.ensure(tenant, TENANT_KIND.organization);
  }

  // A person's own tenant, their member in it and its settings: the member, whom the start's defaults
  // are given to (ConnectorsService.welcome).
  async makePersonal(userId: string): Promise<OwnerRef> {
    const tenant = await this.tenants.create(TENANT_KIND.personal);
    const memberId = await this.members.admitPersonal(tenant, userId);
    await this.settings.ensureFor(tenant.tenantId);
    return { tenantId: tenant.tenantId, memberId };
  }

  // The development seed's developer: their own tenant, made at the first start that finds none.
  async ensurePersonal(userId: string): Promise<TenantRef> {
    return (await this.members.personalTenantOf(userId)) ?? this.makePersonal(userId);
  }

  // Whose work a job or a notification is, as the person's Runner names it (D175): "Personal"
  // or the organization's name.
  async workTenantOf(tenant: TenantRef): Promise<WorkTenant> {
    return assertFound(await this.tenants.workTenantOf(tenant), () => new TenantNotFound());
  }

  // When the tenant a request acts in was made: where its history begins (Outcomes).
  async createdAtOf(tenant: TenantRef): Promise<string> {
    return assertFound(await this.tenants.createdAt(tenant), () => new TenantNotFound());
  }
}
