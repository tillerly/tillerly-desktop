import { Global, Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { MemberSettingRepository } from './member-setting.repository';
import { PrismaMemberSettingRepository } from './prisma/prisma-member-setting.repository';
import { SettingMapper } from './setting.mapper';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { WorkspaceRulesUtils } from './utils/workspace-rules.utils';

@Global()
@Module({
  // MembersModule: whose person a member is, whose settings of the machine a write is (D179).
  imports: [MembersModule],
  controllers: [SettingsController],
  providers: [
    SettingsService,
    SettingMapper,
    WorkspaceRulesUtils,
    { provide: MemberSettingRepository, useClass: PrismaMemberSettingRepository },
  ],
  exports: [SettingsService],
})
export class SettingsModule {}
