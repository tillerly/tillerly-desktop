import { Module } from '@nestjs/common';
import { TeamMemberships } from '../members/team-memberships.port';
import { PrismaTeamMemberships } from './prisma/prisma-team-memberships';
import { TeamMapper } from './team.mapper';

// The teams of members, provided by Teams under the port the members declare (TeamMemberships):
// MembersModule imports this module, not TeamsModule, which imports MembersModule.
@Module({
  providers: [TeamMapper, { provide: TeamMemberships, useClass: PrismaTeamMemberships }],
  exports: [TeamMemberships],
})
export class TeamMembershipsModule {}
