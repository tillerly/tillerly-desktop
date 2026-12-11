import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { PlanPublishingService } from '../../plans/publishing/plan-publishing.service';
import type { ToolRegistrar } from '../mcp.interface';
import type { PlanRunContext } from '../mcp.types';
import { recordPublishedShape, recordPublishErrorShape } from '../mcp.validators';
import { ToolResultUtils } from '../utils/tool-result.utils';

// The publisher reads what to publish, already computed, and records each item it published or
// could not publish.
@Injectable()
export class PublisherTools implements ToolRegistrar<PlanRunContext> {
  constructor(
    private readonly publishing: PlanPublishingService,
    private readonly results: ToolResultUtils,
  ) {}

  register(server: McpServer, { planId, runId, owner }: PlanRunContext): void {
    server.registerTool(
      'get_plan_for_publish',
      {
        description:
          'The plan, the Documentation its ADRs and domain terms go to (the repository, the index of its ADRs and its domain model page), and every draft: the published ones carry their ticket key or page URL.',
      },
      () => this.results.guarded(async () => this.publishing.payload(owner, planId)),
    );

    server.registerTool(
      'record_published',
      {
        description:
          'Record an item you just published: the epic or a ticket with its key in the ticket tracker, an ADR with its page URL and id, a domain term.',
        inputSchema: recordPublishedShape,
      },
      (input) =>
        this.results.guarded(async () => ({
          recorded: await this.publishing.recordPublished({
            tenantId: owner.tenantId,
            planId,
            ...input,
          }),
        })),
    );

    server.registerTool(
      'record_publish_error',
      {
        description:
          'Record why an item could not be published, so the human sees it on the dashboard.',
        inputSchema: recordPublishErrorShape,
      },
      (input) =>
        this.results.guarded(async () => ({
          recorded: await this.publishing.recordError({
            tenantId: owner.tenantId,
            planId,
            runId,
            ...input,
          }),
        })),
    );
  }
}
