import { Module } from '@nestjs/common';
import { CustomPromptsModule } from '../custom-prompts/custom-prompts.module';
import { InvitationsModule } from '../invitations/invitations.module';
import { MembersModule } from '../members/members.module';
import { TenantSettingsModule } from '../tenant-settings/tenant-settings.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { PasswordLinksModule } from '../password-links/password-links.module';
import { TeamsModule } from '../teams/teams.module';
import { UsersModule } from '../users/users.module';
import { SuperAdminsController } from './super-admins.controller';
import { PlatformController } from './platform.controller';
import { PlatformPromptBlocksController } from './platform-prompt-blocks.controller';
import { PlatformMapper } from './platform.mapper';
import { PlatformService } from './platform.service';
import { PlatformAccessGuard } from './platform-access.guard';
import { PlatformTokenGuard } from './platform-token.guard';
import { SuperAdminSignInGuard } from './super-admin-sign-in.guard';
import { PlatformCallerUtils } from './utils/platform-caller.utils';
import { PlatformTokenUtils } from './utils/platform-token.utils';

// The platform (D35, D114, D116): a super admin's API, above every organization, with the platform's
// token from the server or signed in on the control panel.
// It reads and writes no table of its own: each family answers for its rows — the built-in blocks of
// the Prompt Studio are the custom prompts' (BuiltinPromptBlocksService).
@Module({
  imports: [
    CustomPromptsModule,
    OrganizationsModule,
    TenantSettingsModule,
    MembersModule,
    TeamsModule,
    InvitationsModule,
    UsersModule,
    PasswordLinksModule,
  ],
  controllers: [PlatformController, PlatformPromptBlocksController, SuperAdminsController],
  providers: [
    PlatformService,
    PlatformMapper,
    PlatformAccessGuard,
    PlatformTokenGuard,
    SuperAdminSignInGuard,
    PlatformCallerUtils,
    PlatformTokenUtils,
  ],
})
export class PlatformModule {}
