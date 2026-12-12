import { Global, Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { MemberSettingRepository } from './member-setting.repository';
import { PrismaMemberSettingRepository } from './prisma/prisma-member-setting.repository';
import { SettingMapper } from './setting.mapper';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { WorkspaceRulesUtils } from './utils/workspace-rules.utils';

// Each member's settings and their person's (D45, D179), global: Workspace, Actors and the Runner
// app's notifications each read and write what is theirs through `SettingsService`.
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
