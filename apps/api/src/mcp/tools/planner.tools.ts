import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { assertFound } from '../../common/assert';
import { DEFAULT_PRIORITY, REPOSITORIES_NOTICE } from '../../plans/plans.constants';
import { PlanDraftsService } from '../../plans/drafts/plan-drafts.service';
import { PlanConversationService } from '../../plans/plan-conversation.service';
import { PlansService } from '../../plans/plans.service';
import { NotARepositoryOfPlan } from '../mcp.errors';
import type { ToolRegistrar } from '../mcp.interface';
import type { PlanRunContext } from '../mcp.types';
import {
  askQuestionsShape,
  draftIdShape,
  saveAdrDraftShape,
  saveDomainTermShape,
  saveTicketDraftShape,
  updatePlanShape,
} from '../mcp.validators';
import { ToolResultUtils } from '../utils/tool-result.utils';
import type { PlannerPlan } from '../../plans/plans.interface';

// The planner reads its plan and edits its drafts, the same drafts the human edits on the dashboard.
@Injectable()
export class PlannerTools implements ToolRegistrar<PlanRunContext> {
  constructor(
    private readonly plans: PlansService,
    private readonly drafts: PlanDraftsService,
    private readonly conversation: PlanConversationService,
    private readonly results: ToolResultUtils,
  ) {}

  register(server: McpServer, { planId, runId, owner }: PlanRunContext): void {
    server.registerTool(
      'get_plan',
      {
        description:
          'The plan: its title, summary, epic, repositories, and every draft with its id. The human may have edited the drafts.',
      },
      () =>
        this.results.guarded(async () =>
          this.plannerView(await this.plans.ofPlanner(owner, planId)),
        ),
    );

    server.registerTool(
      'update_plan',
      {
        description:
          'Set the title of the plan, or the summary of the agreed design (it becomes the description of the epic), or add repositories to the plan. You never take a repository out: the human does, on the dashboard.',
        inputSchema: updatePlanShape,
      },
      ({ title, summary, addRepositories }) =>
        this.results.guarded(async () => {
          // The planner names itself as the author of the notice it causes.
          await this.plans.change(
            owner,
            planId,
            {
              title,
              summary,
              addProjectIds: await this.plans.repositoriesNamed(
                owner,
                planId,
                addRepositories ?? [],
              ),
            },
            REPOSITORIES_NOTICE.planner,
          );
          const plan = await this.plans.ofPlanner(owner, planId);
          return {
            saved: true,
            repositories: plan.repositories.map((repository) => repository.name),
          };
        }),
    );

    server.registerTool(
      'save_ticket_draft',
      {
        description:
          'Create a ticket draft, or update the one with this id. One repository per ticket. position is T<N>: omitted, the ticket goes last; a ticket can only be blocked by tickets before it.',
        inputSchema: saveTicketDraftShape,
      },
      (draft) =>
        this.results.guarded(async () => {
          const plan = await this.plans.getOrThrow(owner, planId);
          const project = assertFound(
            plan.projects.find((candidate) => candidate.name === draft.repository),
            () =>
              new NotARepositoryOfPlan(
                draft.repository,
                plan.projects.map((candidate) => candidate.name),
              ),
          );
          const ticket = await this.drafts.saveTicket(owner, {
            planId,
            id: draft.id,
            input: {
              projectId: project.id,
              type: draft.type,
              title: draft.title,
              impactedService: draft.impactedService,
              storyPoints: draft.storyPoints,
              priority: draft.priority ?? DEFAULT_PRIORITY,
              description: draft.description,
              blockedBy: draft.blockedBy ?? [],
              position: draft.position,
            },
          });
          return {
            id: ticket.id,
            position: ticket.position,
            trackerSummary: ticket.trackerSummary,
          };
        }),
    );

    server.registerTool(
      'delete_ticket_draft',
      {
        description: 'Delete a ticket draft. The tickets after it move one position earlier.',
        inputSchema: draftIdShape,
      },
      ({ id }) =>
        this.results.guarded(async () => {
          await this.drafts.deleteTicket(owner, { planId, id });
          return { deleted: true };
        }),
    );

    server.registerTool(
      'save_adr_draft',
      {
        description:
          'Create an ADR draft, or update the one with this id. body: Context, Decisions (Decision, Alternatives rejected, Rationale), Consequences.',
        inputSchema: saveAdrDraftShape,
      },
      ({ id, title, tags, body }) =>
        this.results.guarded(async () => ({
          id: (await this.drafts.saveAdr(owner, { planId, id, input: { title, tags, body } })).id,
        })),
    );

    server.registerTool(
      'delete_adr_draft',
      { description: 'Delete an ADR draft.', inputSchema: draftIdShape },
      ({ id }) =>
        this.results.guarded(async () => {
          await this.drafts.deleteAdr(owner, { planId, id });
          return { deleted: true };
        }),
    );

    server.registerTool(
      'save_domain_term',
      {
        description:
          'Add a term of the ubiquitous language to publish on the domain page, or update it (same id, or same term).',
        inputSchema: saveDomainTermShape,
      },
      ({ id, term, definition }) =>
        this.results.guarded(async () => ({
          id: (await this.drafts.saveDomainTerm(owner, { planId, id, input: { term, definition } }))
            .id,
        })),
    );

    server.registerTool(
      'ask_questions',
      {
        description:
          'Ask the human 1 to 3 questions, each with your recommended answer, why, and up to 3 other answers to offer. The dashboard shows them as cards the human answers together, in one message. Ask several only when they are independent. Every question still open is withdrawn: ask again any you still need. Call it once, at the end of your reply, and do not repeat the questions in the reply.',
        inputSchema: askQuestionsShape,
      },
      ({ questions }) =>
        this.results.guarded(async () => ({
          asked: await this.conversation.askQuestions(owner, { planId, runId, questions }),
        })),
    );

    server.registerTool(
      'delete_domain_term',
      { description: 'Delete a domain term draft.', inputSchema: draftIdShape },
      ({ id }) =>
        this.results.guarded(async () => {
          await this.drafts.deleteDomainTerm(owner, { planId, id });
          return { deleted: true };
        }),
    );
  }

  // What the planner reads of its plan: the drafts with their ids, and what is already published.
  private plannerView(plan: PlannerPlan): object {
    return {
      title: plan.title,
      summary: plan.summary,
      status: plan.status,
      epic: plan.epicKey ?? (plan.createEpic ? 'a new epic, created at publish time' : 'none'),
      repositories: plan.repositories.map((repository) => ({
        name: repository.name,
        path: repository.path,
        codeHostRepo: repository.codeHostRepo,
      })),
      tickets: plan.ticketDrafts.map((ticket) => ({
        id: ticket.id,
        position: ticket.position,
        repository: ticket.projectName,
        type: ticket.type,
        title: ticket.title,
        impactedService: ticket.impactedService,
        storyPoints: ticket.storyPoints,
        priority: ticket.priority,
        blockedBy: ticket.blockedBy,
        trackerSummary: ticket.trackerSummary,
        published: ticket.ticketKey,
        changedSincePublished: Boolean(ticket.changedAt),
        description: ticket.description,
      })),
      adrs: plan.adrDrafts.map((adr) => ({
        id: adr.id,
        title: adr.title,
        tags: adr.tags,
        published: adr.pageUrl,
        body: adr.body,
      })),
      // The questions still open, and the decisions: the questions the human answered.
      openQuestions: plan.questions
        .filter((question) => question.status === 'open')
        .map((question) => ({
          question: question.question,
          recommendation: question.recommendation,
        })),
      decisions: plan.questions
        .filter((question) => question.status === 'answered')
        .map((question) => ({ question: question.question, answer: question.answer })),
      domainTerms: plan.domainTermDrafts.map((term) => ({
        id: term.id,
        term: term.term,
        definition: term.definition,
        published: Boolean(term.publishedAt),
      })),
    };
  }
}
