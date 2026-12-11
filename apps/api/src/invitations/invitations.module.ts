import { Module } from '@nestjs/common';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { TenantsModule } from '../tenants/tenants.module';
import { MembersModule } from '../members/members.module';
import { TeamsModule } from '../teams/teams.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { UsersModule } from '../users/users.module';
import { InvitationMapper } from './invitation.mapper';
import { InvitationRepository } from './invitation.repository';
import { InvitationsController } from './invitations.controller';
import { InvitationLinksController } from './invitation-links.controller';
import { InvitationsService } from './invitations.service';
import { PrismaInvitationRepository } from './prisma/prisma-invitation.repository';
import { InvitationRulesUtils } from './utils/invitation-rules.utils';
import { InvitationTokenUtils } from './utils/invitation-token.utils';

// The invitations (D37, D42, D43): who invites whom into an organization and its teams, their links,
// and their acceptance; the platform's too (D114).
@Module({
  imports: [
    MembersModule,
    TeamsModule,
    UsersModule,
    SignInsModule,
    TenantsModule,
    EntitlementsModule,
  ],
  controllers: [InvitationsController, InvitationLinksController],
  providers: [
    InvitationsService,
    InvitationMapper,
    InvitationRulesUtils,
    InvitationTokenUtils,
    { provide: InvitationRepository, useClass: PrismaInvitationRepository },
  ],
  // The platform's invitations (D114) are its use cases too.
  exports: [InvitationsService],
})
export class InvitationsModule {}
