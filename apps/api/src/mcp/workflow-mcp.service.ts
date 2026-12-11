import { Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ActorType } from '../actors/actors.types';
import { assertFound } from '../common/assert';
import type { RunContext } from '../runs/runs.interface';
import { WORKFLOW_SERVER_INFO } from './mcp.constants';
import { RunHasNoPlan, RunHasNoProject } from './mcp.errors';
import type { PlanRunContext, ProjectRunContext } from './mcp.types';
import { PlannerTools } from './tools/planner.tools';
import { PublisherTools } from './tools/publisher.tools';
import { ResolverTools } from './tools/resolver.tools';
import { TriageTools } from './tools/triage.tools';

// The tools the agents use instead of STATE.md and of curl on Bitbucket. Each request builds a
// server bound to the run that holds the token: a resolver sees only its project, a planner and a
// publisher only their plan. A tool a role does not need is not on its server.
@Injectable()
export class WorkflowMcpService {
  // The registrar of each actor's tools (mcp/tools/<actor>.tools.ts), given the run bound to what it
  // works on (its definition's worksOn): the tools it registers are its definition's workflowTools.
  private readonly registrars: Record<ActorType, (server: McpServer, context: RunContext) => void> =
    {
      triage: (server, context) => this.triage.register(server, this.onProject(context)),
      resolver: (server, context) => this.resolver.register(server, this.onProject(context)),
      planner: (server, context) => this.planner.register(server, this.onPlan(context)),
      publisher: (server, context) => this.publisher.register(server, this.onPlan(context)),
    };

  constructor(
    private readonly triage: TriageTools,
    private readonly resolver: ResolverTools,
    private readonly planner: PlannerTools,
    private readonly publisher: PublisherTools,
  ) {}

  createServer(context: RunContext): McpServer {
    const server = new McpServer(WORKFLOW_SERVER_INFO);
    this.registrars[context.actorType](server, context);
    return server;
  }

  // A run on a project: the triage's, a resolver's.
  private onProject(context: RunContext): ProjectRunContext {
    return { ...context, projectId: assertFound(context.projectId, () => new RunHasNoProject()) };
  }

  // A run on a plan: the planner's, the publisher's.
  private onPlan(context: RunContext): PlanRunContext {
    return { ...context, planId: assertFound(context.planId, () => new RunHasNoPlan()) };
  }
}
