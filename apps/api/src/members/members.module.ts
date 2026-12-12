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

// The members (D50, D51): who is asking (`GET /api/me`), the members' list and their role, the
// access of each level of route, the organization admin's guard and who may reassign a member's work.
// Their teams come from the port Teams provides (`TeamMembershipsModule`), so that the members, which
// `TeamsModule` imports, need not import it back.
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
