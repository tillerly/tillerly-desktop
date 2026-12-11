import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { TenantSettingsModule } from '../tenant-settings/tenant-settings.module';
import { PrismaTenantRepository } from './prisma/prisma-tenant.repository';
import { TenantMapper } from './tenant.mapper';
import { TenantRepository } from './tenant.repository';
import { TenantsService } from './tenants.service';

// The tenants (D174): the one module that writes tenants. A person's own is made with their
// member (MembersModule) and its settings (TenantSettingsModule).
@Module({
  imports: [MembersModule, TenantSettingsModule],
  providers: [
    TenantsService,
    TenantMapper,
    { provide: TenantRepository, useClass: PrismaTenantRepository },
  ],
  exports: [TenantsService],
})
export class TenantsModule {}
