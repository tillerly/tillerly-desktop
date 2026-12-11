import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { PrismaTeamRepository } from './prisma/prisma-team.repository';
import { TeamMapper } from './team.mapper';
import { TeamRepository } from './team.repository';
import { TeamsController } from './teams.controller';
import { TeamsService } from './teams.service';
import { TeamRulesUtils } from './utils/team-rules.utils';

@Module({
  imports: [MembersModule],
  controllers: [TeamsController],
  providers: [
    TeamsService,
    TeamMapper,
    TeamRulesUtils,
    { provide: TeamRepository, useClass: PrismaTeamRepository },
  ],
  exports: [TeamsService],
})
export class TeamsModule {}
