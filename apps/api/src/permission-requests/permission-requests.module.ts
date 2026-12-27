import { Module } from '@nestjs/common';
import { PoliciesModule } from '../policies/policies.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { PermissionRequestMapper } from './permission-request.mapper';
import { PermissionRequestQueriesService } from './permission-request-queries.service';
import { PermissionRequestRepository } from './permission-request.repository';
import { PermissionRequestsController } from './permission-requests.controller';
import { PermissionRequestsListener } from './permission-requests.listener';
import { PermissionRequestsService } from './permission-requests.service';
import { PrismaPermissionRequestRepository } from './prisma/prisma-permission-request.repository';
import { RunnerPermissionRequestsController } from './runner-permission-requests.controller';
import { AlwaysRuleUtils } from './utils/always-rule.utils';
import { PermissionAnswerRulesUtils } from './utils/permission-answer-rules.utils';

// The Permission requests (D154): what a running session asks its member beyond their Policy. It
// writes permission_requests alone; it asks RunsModule's channel (RunnerChannelService) whether a run
// is held and to push an answer, and PoliciesModule (PolicyRulesService) to write Always's rule — both
// import nothing of it. The connectors a tool is read back to come from the global ConnectorsModule;
// RunnersModule gives the Runner's guard; WorkModule (SessionTicketUtils) the ticket a session is on,
// the one its request is announced with. NotificationsModule reads it (PermissionRequestQueriesService).
@Module({
  imports: [RunsModule, PoliciesModule, RunnersModule, WorkModule],
  controllers: [PermissionRequestsController, RunnerPermissionRequestsController],
  providers: [
    PermissionRequestsService,
    PermissionRequestQueriesService,
    PermissionRequestsListener,
    PermissionRequestMapper,
    AlwaysRuleUtils,
    PermissionAnswerRulesUtils,
    { provide: PermissionRequestRepository, useClass: PrismaPermissionRequestRepository },
  ],
  exports: [PermissionRequestQueriesService],
})
export class PermissionRequestsModule {}
