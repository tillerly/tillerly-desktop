import { Module } from '@nestjs/common';
import { BuilderModule } from '../builder/builder.module';
import { CredentialsModule } from '../credentials/credentials.module';
import { MembersModule } from '../members/members.module';
import { PasswordLinksModule } from '../password-links/password-links.module';
import { RunsModule } from '../runs/runs.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { TeamsModule } from '../teams/teams.module';
import { TriageSchedulesModule } from '../triage-schedules/triage-schedules.module';
import { WorkModule } from '../work/work.module';
import { DeactivationController } from './deactivation.controller';
import { DeactivationMapper } from './deactivation.mapper';
import { DeactivationService } from './deactivation.service';
import { DeactivationRulesUtils } from './utils/deactivation-rules.utils';

// Deactivation composes the modules whose rows a member leaves and reads their live work:
// it lives beside them, as Reassign does, since Members is imported by most of them.
@Module({
  imports: [
    BuilderModule,
    CredentialsModule,
    MembersModule,
    PasswordLinksModule,
    RunsModule,
    SignInsModule,
    TeamsModule,
    TriageSchedulesModule,
    WorkModule,
  ],
  controllers: [DeactivationController],
  providers: [DeactivationService, DeactivationMapper, DeactivationRulesUtils],
})
export class DeactivationModule {}
