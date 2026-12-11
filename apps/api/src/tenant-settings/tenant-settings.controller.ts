import { Body, Get, Patch } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { OrganizationAdmin } from '../members/organization-admin.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { TenantSettingsService } from './tenant-settings.service';
import type { UpdateTenantSettingsBody, TenantSettingsView } from './tenant-settings.types';
import { updateTenantSettingsBodySchema } from './tenant-settings.validators';

// A tenant's settings (D119): every member reads them; an organization admin changes an
// organization's, and a person their own tenant's. At /api/organization/settings, the organization's,
// while a version reads it, and at /api/tenants/:tenantId/settings, the tenant's the URL names.
@TenantController('organization/settings', 'settings')
export class TenantSettingsController {
  constructor(private readonly settings: TenantSettingsService) {}

  @Get()
  get(@CurrentMemberOf() member: CurrentMember): Promise<TenantSettingsView> {
    return this.settings.of(member);
  }

  @Patch()
  @OrganizationAdmin()
  update(
    @Body(new ZodValidationPipe(updateTenantSettingsBodySchema))
    body: UpdateTenantSettingsBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TenantSettingsView> {
    return this.settings.update(member, body);
  }
}
