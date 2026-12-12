import { SessionStopsService } from '../../src/work/stops/session-stops.service';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ACTOR_ORDER, WORKFLOW_TOOLS } from '../../src/actors/actor-definitions.constants';
import type { ActorType } from '../../src/actors/actors.types';
import type { CiLogReadersService } from '../../src/connectors/ci/ci-log-readers.service';
import type { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { PlanDraftsService } from '../../src/plans/drafts/plan-drafts.service';
import type { PlanConversationService } from '../../src/plans/plan-conversation.service';
import type { PlansService } from '../../src/plans/plans.service';
import type { PlanPublishingService } from '../../src/plans/publishing/plan-publishing.service';
import type { ErrorSignaturesService } from '../../src/error-signatures/error-signatures.service';
import type { RunProjectUtils } from '../../src/mcp/utils/run-project.utils';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import type { TicketsService } from '../../src/work/tickets/tickets.service';
import { PlannerTools } from '../../src/mcp/tools/planner.tools';
import { PublisherTools } from '../../src/mcp/tools/publisher.tools';
import { ResolverTools } from '../../src/mcp/tools/resolver.tools';
import { TriageTools } from '../../src/mcp/tools/triage.tools';
import { WorkflowMcpService } from '../../src/mcp/workflow-mcp.service';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ToolResultUtils } from '../../src/mcp/utils/tool-result.utils';

// The workflow MCP server of each actor's session holds exactly the tools its definition allows
// (WORKFLOW_TOOLS): no tool granted that the server lacks, none on it that the session may not
// call.

// Registering a tool calls no service: the services are never reached here.
const results = new ToolResultUtils(new ErrorUtils());
const service = new WorkflowMcpService(
  new TriageTools(
    {} as ErrorSignaturesService,
    {} as HumanActionsService,
    {} as RunProjectUtils,
    results,
  ),
  new ResolverTools(
    {} as TicketsService,
    {} as RunQueriesService,
    {} as HumanActionsService,
    {} as RunProjectUtils,
    {} as CodeHostsService,
    results,
    {} as SessionStopsService,
    {} as CiLogReadersService,
  ),
  new PlannerTools(
    {} as PlansService,
    {} as PlanDraftsService,
    {} as PlanConversationService,
    results,
  ),
  new PublisherTools({} as PlanPublishingService, results),
);

const toolsOnTheServerOf = (actorType: ActorType): string[] => {
  const registered = vi.spyOn(McpServer.prototype, 'registerTool');
  service.createServer({
    runId: 'run-1',
    owner: { tenantId: 'org-1', memberId: 'member-1' },
    projectId: 'project-1',
    planId: 'plan-1',
    actorType,
    slot: 1,
    resolverCount: 1,
  });
  return registered.mock.calls.map((call) => String(call[0])).sort();
};

afterEach(() => {
  vi.restoreAllMocks();
});

// The tools an actor's definition allows (WORKFLOW_TOOLS, granted to its session's policy) and the
// tools its registrar puts on its server (mcp/tools/<actor>.tools.ts) are two lists: they must agree,
// or a session is granted a tool it never finds, or finds one it may not call. The order is not
// theirs to agree on.
describe("The workflow server of each actor's session", () => {
  test.each(ACTOR_ORDER)(
    'Given a session of the %s, when its server is built, then it holds exactly the tools its definition allows',
    (actorType) => {
      expect(toolsOnTheServerOf(actorType)).toStrictEqual([...WORKFLOW_TOOLS[actorType]].sort());
    },
  );
});
