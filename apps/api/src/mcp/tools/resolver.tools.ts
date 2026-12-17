import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { CiLogReadersService } from '../../connectors/ci/ci-log-readers.service';
import { CI_LOG_TAIL_DEFAULT_BYTES } from '../../connectors/ci/ci.constants';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { RunQueriesService } from '../../runs/views/run-queries.service';
import { HumanActionsService } from '../../work/human-actions/human-actions.service';
import { TicketsService } from '../../work/tickets/tickets.service';
import type { TicketRecord } from '../../work/work.interface';
import type { TicketOut, ToolRegistrar } from '../mcp.interface';
import type { ProjectRunContext } from '../mcp.types';
import { SessionStopsService } from '../../work/stops/session-stops.service';
import {
  addHumanActionShape,
  askResolverQuestionsShape,
  claimTicketShape,
  getPullRequestShape,
  listCiJobsShape,
  listPullRequestCommentsShape,
  readCiLogShape,
  updateTicketShape,
} from '../mcp.validators';
import { RunProjectUtils } from '../utils/run-project.utils';
import { ToolResultUtils } from '../utils/tool-result.utils';

// The tools a resolver uses instead of STATE.md and of curl on the code host. Every tool acts within the
// run's project and slot: a resolver sees and changes only what it holds.
@Injectable()
export class ResolverTools implements ToolRegistrar<ProjectRunContext> {
  constructor(
    private readonly tickets: TicketsService,
    private readonly runs: RunQueriesService,
    private readonly humanActions: HumanActionsService,
    private readonly runProjects: RunProjectUtils,
    private readonly codeHosts: CodeHostsService,
    private readonly results: ToolResultUtils,
    private readonly stops: SessionStopsService,
    private readonly ciLogs: CiLogReadersService,
  ) {}

  register(server: McpServer, context: ProjectRunContext): void {
    const { projectId, slot, runId, owner } = context;

    server.registerTool(
      'get_state',
      {
        description:
          'Your open tickets, your tickets merged or declined recently, the items waiting for a human, the answers to the questions you last asked on your tickets, and the tickets other resolvers hold.',
      },
      () =>
        this.results.guarded(async () => {
          const project = await this.runProjects.projectOf(owner, projectId);
          const [{ own, otherResolvers, recentlyClosed }, actions] = await Promise.all([
            this.tickets.resolverState(owner, projectId, slot),
            this.humanActions.list(owner, { done: false, projectId, actorType: 'resolver', slot }),
          ]);
          const answers = await this.humanActions.answersOf(
            owner,
            projectId,
            own.map((ticket) => ticket.key),
          );
          return {
            repository: project.name,
            codeHostRepo: project.codeHostRepo,
            resolver: { number: slot, count: context.resolverCount },
            tickets: own.map((ticket) => this.ticketOut(ticket)),
            recentlyClosedTickets: recentlyClosed.map((ticket) => this.ticketOut(ticket)),
            waitingForHuman: actions.items.map((action) => ({
              ticketKey: action.ticketKey,
              pullRequestId: action.pullRequestId,
              message: action.message,
            })),
            // The last questions you asked on each of your tickets with ask_questions, and the
            // human's answers (D159).
            answers,
            otherResolversTickets: otherResolvers.map((ticket) => ({
              key: ticket.key,
              resolver: ticket.slot,
            })),
          };
        }),
    );

    server.registerTool(
      'claim_ticket',
      {
        description:
          'Take a ticket of the tracker before working on it, on the branch the service gives it. Answers claimed: false when another resolver holds it.',
        inputSchema: claimTicketShape,
      },
      ({ ticketKey }) =>
        this.results.guarded(async () => {
          const [startedFor, tracker] = await Promise.all([
            this.runs.startedFor(runId),
            this.runProjects.trackerOf(owner, projectId),
          ]);
          const result = await this.tickets.claim({
            projectId,
            key: ticketKey,
            slot,
            runId,
            startedFor,
            owner,
            tracker,
          });
          return result.claimed
            ? { claimed: true, ticket: result.ticket && this.ticketOut(result.ticket) }
            : { claimed: false, heldBy: result.heldBy };
        }),
    );

    server.registerTool(
      'update_ticket',
      {
        description:
          'Change the status, last comment seen or notes of one of your tickets: never its branch, which the service gives it, nor its pull request, which the service finds. Only the fields you pass change. merged and declined are accepted only when the code host shows its pull request merged or declined.',
        inputSchema: updateTicketShape,
      },
      ({ ticketKey, ...patch }) =>
        this.results.guarded(async () =>
          this.ticketOut(
            await this.tickets.updateOwn({ projectId, key: ticketKey, slot, runId, owner, patch }),
          ),
        ),
    );

    server.registerTool(
      'add_human_action',
      {
        description:
          'Ask a human to do something. Adding an item that is already open changes nothing.',
        inputSchema: addHumanActionShape,
      },
      ({ ticketKey, pullRequestId, message }) =>
        this.results.guarded(async () => {
          const { created } = await this.humanActions.add({
            owner,
            projectId,
            actorType: 'resolver',
            slot,
            ticketKey,
            pullRequestId,
            message,
            runId,
          });
          return { added: created };
        }),
    );

    server.registerTool(
      'ask_questions',
      {
        description:
          'When you cannot complete a ticket, ask its human 1 to 3 questions, each with your recommended answer, why, and up to 3 other answers to offer; say in tried what you did and why you stopped. The ticket waits for them (needs_human): nothing is written on the ticket tracker, and their answers resume it. Then end your session.',
        inputSchema: askResolverQuestionsShape,
      },
      ({ ticketKey, tried, questions }) =>
        this.results.guarded(async () => {
          const { created } = await this.stops.ask({
            owner,
            projectId,
            slot,
            runId,
            key: ticketKey,
            tried,
            questions,
          });
          return { asked: created };
        }),
    );

    server.registerTool(
      'list_pull_requests',
      {
        description:
          'The open pull requests whose source branch is the branch of an open ticket, with that ticket.',
      },
      () =>
        this.results.guarded(async () =>
          this.tickets.resolverPullRequests(
            owner,
            await this.runProjects.repositoryOf(owner, projectId),
          ),
        ),
    );

    server.registerTool(
      'get_pull_request',
      {
        description: 'One pull request, with its state: open, merged or closed.',
        inputSchema: getPullRequestShape,
      },
      ({ pullRequestId }) =>
        this.results.guarded(async () => {
          const { codeHost, repo } = await this.runProjects.repositoryOf(owner, projectId);
          return this.codeHosts.of(codeHost).getPullRequest(owner, { repo, id: pullRequestId });
        }),
    );

    server.registerTool(
      'list_pull_request_comments',
      {
        description:
          'The comments of a pull request after the cursor `after` that are neither deleted nor resolved, oldest first, each with its cursor; every one without `after`. On a public repository, only those of who may write in it.',
        inputSchema: listPullRequestCommentsShape,
      },
      ({ pullRequestId, after, afterId }) =>
        this.results.guarded(async () => {
          const { codeHost, repo } = await this.runProjects.repositoryOf(owner, projectId);
          const { comments } = await this.codeHosts
            .of(codeHost)
            .listComments(owner, { repo, id: pullRequestId, after: after ?? afterId });
          return comments;
        }),
    );

    server.registerTool(
      'list_ci_jobs',
      {
        description:
          'The failed jobs of a red CI build whose logs this server reads over REST, by its link, each with the id read_ci_log reads its log by. For a build whose CI exposes its own log tools, read the logs with those instead.',
        inputSchema: listCiJobsShape,
      },
      ({ build }) =>
        this.results.guarded(async () => ({
          jobs: await this.ciLogs.failedJobsOf(owner, { url: build }),
        })),
    );

    server.registerTool(
      'read_ci_log',
      {
        description:
          "The tail of one failed job's log of a red CI build whose logs this server reads over REST: pass the build's link and a job id list_ci_jobs gave, and how many bytes of the end to read (the last 64 KB by default). For a build whose CI exposes its own log tools, use those instead.",
        inputSchema: readCiLogShape,
      },
      ({ build, jobId, bytes }) =>
        this.results.guarded(async () =>
          this.ciLogs.logOf(
            owner,
            { url: build, id: jobId },
            { bytes: bytes ?? CI_LOG_TAIL_DEFAULT_BYTES },
          ),
        ),
    );
  }

  private ticketOut(ticket: TicketRecord): TicketOut {
    return {
      key: ticket.key,
      resolver: ticket.slot,
      status: ticket.status,
      branch: ticket.branch,
      pullRequestId: ticket.pullRequestId,
      lastCommentSeen: ticket.lastCommentSeen,
      notes: ticket.notes,
    };
  }
}
