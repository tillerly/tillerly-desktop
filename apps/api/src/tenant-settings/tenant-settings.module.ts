import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { TenantSettingsController } from './tenant-settings.controller';
import { TenantSettingsMapper } from './tenant-settings.mapper';
import { TenantSettingsQueriesService } from './tenant-settings-queries.service';
import { TenantSettingsRepository } from './tenant-settings.repository';
import { TenantSettingsService } from './tenant-settings.service';
import { PrismaTenantSettingsRepository } from './prisma/prisma-tenant-settings.repository';

// The tenants' settings (D119): the one module that writes tenant_settings. MembersModule
// provides what the organization admin's guard reads.
@Module({
  imports: [MembersModule],
  controllers: [TenantSettingsController],
  providers: [
    TenantSettingsService,
    TenantSettingsQueriesService,
    TenantSettingsMapper,
    { provide: TenantSettingsRepository, useClass: PrismaTenantSettingsRepository },
  ],
  exports: [TenantSettingsService, TenantSettingsQueriesService],
})
export class TenantSettingsModule {}
