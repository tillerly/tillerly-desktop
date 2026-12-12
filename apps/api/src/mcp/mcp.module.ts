import { Module } from '@nestjs/common';
import { ErrorSignaturesModule } from '../error-signatures/error-signatures.module';
import { PlansModule } from '../plans/plans.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { McpController } from './mcp.controller';
import { PlannerTools } from './tools/planner.tools';
import { PublisherTools } from './tools/publisher.tools';
import { ResolverTools } from './tools/resolver.tools';
import { TriageTools } from './tools/triage.tools';
import { RunProjectUtils } from './utils/run-project.utils';
import { ToolResultUtils } from './utils/tool-result.utils';
import { WorkflowMcpService } from './workflow-mcp.service';

// The workflow MCP server's module: imports `RunsModule`, `RunnersModule` (its guard),
// `WorkModule`, `PlansModule`, `ProjectsModule` and `ErrorSignaturesModule` (the connectors are
// global); provides the controller, the service, the four registrars of the roles,
// `ToolResultUtils` and `RunProjectUtils`.
@Module({
  imports: [
    RunsModule,
    RunnersModule,
    WorkModule,
    PlansModule,
    ProjectsModule,
    ErrorSignaturesModule,
  ],
  controllers: [McpController],
  providers: [
    WorkflowMcpService,
    TriageTools,
    ResolverTools,
    PlannerTools,
    PublisherTools,
    ToolResultUtils,
    RunProjectUtils,
  ],
})
export class McpModule {}
