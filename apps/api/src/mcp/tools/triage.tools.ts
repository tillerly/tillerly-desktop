import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ClaimScope } from '../../error-signatures/error-signatures.interface';
import { ErrorSignaturesService } from '../../error-signatures/error-signatures.service';
import { HumanActionsService } from '../../work/human-actions/human-actions.service';
import type { ToolRegistrar } from '../mcp.interface';
import type { ProjectRunContext } from '../mcp.types';
import { claimErrorSignatureShape, reportCreatedTicketShape } from '../mcp.validators';
import { RunProjectUtils } from '../utils/run-project.utils';
import { ToolResultUtils } from '../utils/tool-result.utils';

// The triage claims each error before it files its bug (D18, D107), and reports the bugs it filed: the
// claim takes the bug's key, and the dashboard asks a human to groom each one.
@Injectable()
export class TriageTools implements ToolRegistrar<ProjectRunContext> {
  constructor(
    private readonly signatures: ErrorSignaturesService,
    private readonly humanActions: HumanActionsService,
    private readonly runProjects: RunProjectUtils,
    private readonly results: ToolResultUtils,
  ) {}

  register(server: McpServer, context: ProjectRunContext): void {
    server.registerTool(
      'claim_error_signature',
      {
        description:
          'Claim an error before you create its bug, so that no other triage of this repository creates it too. claimed: create the bug. Refused with a ticketKey: that bug tracks the error; if it is closed, the error came back: claim again with supersedes set to it. Refused with no ticketKey: another triage is filing it; skip it.',
        inputSchema: claimErrorSignatureShape,
      },
      ({ signature, supersedes }) =>
        this.results.guarded(async () =>
          this.signatures.claim({
            ...(await this.scopeOf(context)),
            runId: context.runId,
            signature,
            supersedes: supersedes ?? null,
          }),
        ),
    );

    server.registerTool(
      'report_created_ticket',
      {
        description:
          'Report a bug ticket you just created on the tracker, with the signature you claimed for it, so the dashboard asks a human to groom it.',
        inputSchema: reportCreatedTicketShape,
      },
      ({ ticketKey, title, signature }) =>
        this.results.guarded(async () => {
          await this.signatures.complete({
            ...(await this.scopeOf(context)),
            runId: context.runId,
            signature,
            ticketKey,
          });
          const { created } = await this.humanActions.add({
            owner: context.owner,
            projectId: context.projectId,
            actorType: 'triage',
            slot: 1,
            ticketKey,
            runId: context.runId,
            message: `Groom "${title}", then start it from the Builder, or close it`,
          });
          return { recorded: created };
        }),
    );
  }

  // The repository the run's errors are claimed in: its organization's, its project's on the code host.
  private async scopeOf({ owner, projectId }: ProjectRunContext): Promise<ClaimScope> {
    const { codeHost, repo } = await this.runProjects.repositoryOf(owner, projectId);
    return { tenantId: owner.tenantId, codeHost, codeHostRepo: repo };
  }
}
