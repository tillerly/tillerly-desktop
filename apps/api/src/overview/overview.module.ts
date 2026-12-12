import { Module } from '@nestjs/common';
import { CredentialsModule } from '../credentials/credentials.module';
import { HarnessesModule } from '../harnesses/harnesses.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { AlertsService } from './alerts.service';
import { OverviewController } from './overview.controller';
import { AlertRulesUtils } from './utils/alert-rules.utils';
import { UsageAlertsUtils } from './utils/usage-alerts.utils';
import { WaitingReasonsUtils } from './utils/waiting-reasons.utils';

// The alerts' module: the modules whose services it asks the facts of, its controller,
// AlertsService and the utils that turn the facts into alerts.
//
// `SettingsService` and the connectors (`ConnectorsModule.forPlugins`) are global, so not imported.
@Module({
  imports: [
    HarnessesModule,
    RunsModule,
    RunnersModule,
    CredentialsModule,
    WorkModule,
    ProjectsModule,
  ],
  controllers: [OverviewController],
  providers: [AlertsService, AlertRulesUtils, UsageAlertsUtils, WaitingReasonsUtils],
})
export class OverviewModule {}
