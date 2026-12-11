import { Module } from '@nestjs/common';
import { TeamMembershipsModule } from '../teams/team-memberships.module';
import { PrismaMemberRepository } from './prisma/prisma-member.repository';
import { MeController } from './me.controller';
import { MemberMapper } from './member.mapper';
import { MemberRepository } from './member.repository';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { OrganizationAdminGuard } from './organization-admin.guard';
import { MemberAccessUtils } from './utils/member-access.utils';
import { MemberRolesUtils } from './utils/member-roles.utils';

@Module({
  imports: [TeamMembershipsModule],
  controllers: [MeController, MembersController],
  providers: [
    MembersService,
    MemberMapper,
    MemberAccessUtils,
    MemberRolesUtils,
    OrganizationAdminGuard,
    { provide: MemberRepository, useClass: PrismaMemberRepository },
  ],
  exports: [MembersService, MemberAccessUtils, MemberRolesUtils, OrganizationAdminGuard],
})
export class MembersModule {}
