import { Module } from '@nestjs/common';
import { BuilderModule } from '../builder/builder.module';
import { MembersModule } from '../members/members.module';
import { RunsModule } from '../runs/runs.module';
import { TeamsModule } from '../teams/teams.module';
import { TenantsModule } from '../tenants/tenants.module';
import { WorkModule } from '../work/work.module';
import { OutcomesController } from './outcomes.controller';
import { OutcomesMapper } from './outcomes.mapper';
import { OutcomesService } from './outcomes.service';
import { OutcomeFiguresUtils } from './utils/outcome-figures.utils';
import { OutcomesAccessUtils } from './utils/outcomes-access.utils';
import { OutcomeDaysUtils } from './utils/outcome-days.utils';

// Outcomes reads the modules that own each fact (D149): it lives beside them, as the members' activity
// does. The outbox's events come from the global DomainEventsModule.
@Module({
  imports: [BuilderModule, MembersModule, RunsModule, TeamsModule, TenantsModule, WorkModule],
  controllers: [OutcomesController],
  providers: [
    OutcomesService,
    OutcomesMapper,
    OutcomesAccessUtils,
    OutcomeDaysUtils,
    OutcomeFiguresUtils,
  ],
})
export class OutcomesModule {}
