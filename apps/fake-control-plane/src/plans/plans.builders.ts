import { DAY_MS, HOUR_MS } from '@tillerly/contracts/common/common.constants';
import type {
  AdrDraftBody,
  DomainTermBody,
  TicketDraftBody,
} from '@tillerly/contracts/plans/drafts/drafts.types';
import type {
  CreatePlanBody,
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanMessageView,
  PlanQuestionView,
  PlanRepositoryView,
  PlanSummaryView,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { TimeUtils } from '../common/utils/time.utils';
import type { ReassignUtils } from '../reassign/utils/reassign.utils';
import { ACME_IDS, ACME_TICKETS, EXAMPLE_PERSON, ROBIN_IN_ACME } from '../world/world.constants';
import type { FakeMember, TenantSeed } from '../world/world.interface';
import {
  CHECKOUT_COSTS,
  CHECKOUT_DRAFTS,
  CHECKOUT_PLAN,
  EXAMPLE_PROJECTS,
  NOT_IMPLEMENTED,
  PLAN_ROW_IDS,
  PUBLISHED_NOT_REQUESTED,
  WAITING_FOR_A_RESOLVER,
} from './plans.constants';
import type {
  ExampleProject,
  FakePlan,
  PlansState,
  TicketPublication,
  WorkOwner,
} from './plans.interface';

// The views of Planning, built from the fake's plans, every field written; and the example's plan,
// the Acme organization's — a person's own tenant starts with none.
export class PlansBuilders {
  constructor(
    private readonly time: TimeUtils,
    private readonly reassign: ReassignUtils,
  ) {}

  private readonly seeds: Record<TenantKind, (seed: TenantSeed) => PlansState> = {
    organization: (seed) => ({ plans: [this.checkoutPlan(seed.startedAt)] }),
    personal: () => ({ plans: [] }),
  };

  stateOf(seed: TenantSeed): PlansState {
    return this.seeds[seed.tenant.kind](seed);
  }

  // A plan made by its owner: its brief the first message of its conversation.
  newPlan(id: string, owner: WorkOwner, body: CreatePlanBody, at: string): FakePlan {
    return {
      id,
      owner,
      title: body.title,
      summary: null,
      status: 'draft',
      epicKey: body.epicKey ?? null,
      createEpic: body.createEpic,
      projectIds: body.projectIds,
      documentationProjectId: body.documentationProjectId ?? null,
      builderTicket: null,
      messages: [],
      questions: [],
      tickets: [],
      adrs: [],
      terms: [],
      implementationRequestedAt: null,
      publishedAt: null,
      planningCostUsd: 0,
      implementationCostUsd: 0,
      createdAt: at,
      updatedAt: at,
    };
  }

  summaryOf(plan: FakePlan, reader: FakeMember): PlanSummaryView {
    return {
      id: plan.id,
      owner: { id: plan.owner.id, name: plan.owner.name },
      reassignable: this.reassign.reassignable(plan.owner.id, reader),
      title: plan.title,
      status: plan.status,
      epicKey: plan.epicKey,
      createEpic: plan.createEpic,
      repositories: this.repositoriesOf(plan.projectIds),
      tickets: this.ticketCounts(plan),
      openQuestions: this.openQuestions(plan),
      adrs: this.publishedCount(plan.adrs),
      domainTerms: this.publishedCount(plan.terms),
      documentationProjectId: plan.documentationProjectId,
      builderTicket: plan.builderTicket,
      publishesIn: this.publishesIn(plan),
      documentationLeftOut: { adrs: 0, domainTerms: 0 },
      activeRun: null,
      implementationRequestedAt: plan.implementationRequestedAt,
      planningCostUsd: plan.planningCostUsd,
      implementationCostUsd: plan.implementationCostUsd,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    };
  }

  detailOf(plan: FakePlan, reader: FakeMember): PlanDetailView {
    return {
      id: plan.id,
      owner: { id: plan.owner.id, name: plan.owner.name },
      reassignable: this.reassign.reassignable(plan.owner.id, reader),
      title: plan.title,
      status: plan.status,
      epicKey: plan.epicKey,
      createEpic: plan.createEpic,
      repositories: this.repositoriesOf(plan.projectIds),
      tickets: this.ticketCounts(plan),
      openQuestions: this.openQuestions(plan),
      adrs: this.publishedCount(plan.adrs),
      domainTerms: this.publishedCount(plan.terms),
      documentationProjectId: plan.documentationProjectId,
      builderTicket: plan.builderTicket,
      publishesIn: this.publishesIn(plan),
      documentationLeftOut: { adrs: 0, domainTerms: 0 },
      activeRun: null,
      implementationRequestedAt: plan.implementationRequestedAt,
      planningCostUsd: plan.planningCostUsd,
      implementationCostUsd: plan.implementationCostUsd,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
      summary: plan.summary,
      publishedAt: plan.publishedAt,
      messages: plan.messages,
      questions: plan.questions,
      ticketDrafts: plan.tickets,
      adrDrafts: plan.adrs,
      domainTermDrafts: plan.terms,
    };
  }

  // A message of the plan's owner; the turn it started, if any.
  userMessageOf(id: string, content: string, runId: string | null, at: string): PlanMessageView {
    return { id, role: 'user', content, runId, createdAt: at };
  }

  // A ticket draft as the dashboard or the planner wrote it, at the end of the plan unless it names its
  // place.
  newTicketOf(id: string, body: TicketDraftBody, position: number): PlanTicketView {
    return this.ticketWith(id, body, body.position ?? position, {
      origin: 'planned',
      ticketKey: null,
      publishedAt: null,
      changedAt: null,
      implementation: NOT_IMPLEMENTED,
    });
  }

  // A ticket draft edited: once published, changed since (publishing again updates it).
  editedTicketOf(kept: PlanTicketView, body: TicketDraftBody, at: string): PlanTicketView {
    return this.ticketWith(kept.id, body, body.position ?? kept.position, {
      origin: kept.origin,
      ticketKey: kept.ticketKey,
      publishedAt: kept.publishedAt,
      changedAt: kept.publishedAt === null ? null : at,
      implementation: kept.implementation,
    });
  }

  // A ticket draft published under its key, now.
  publishedTicketOf(ticket: PlanTicketView, key: string, at: string): PlanTicketView {
    return this.ticketWith(ticket.id, this.bodyOf(ticket), ticket.position, {
      origin: ticket.origin,
      ticketKey: key,
      publishedAt: at,
      changedAt: null,
      implementation: PUBLISHED_NOT_REQUESTED,
    });
  }

  // A ticket whose implementation was asked for: waiting for a resolver.
  waitingTicketOf(ticket: PlanTicketView): PlanTicketView {
    return this.ticketWith(ticket.id, this.bodyOf(ticket), ticket.position, {
      origin: ticket.origin,
      ticketKey: ticket.ticketKey,
      publishedAt: ticket.publishedAt,
      changedAt: ticket.changedAt,
      implementation: WAITING_FOR_A_RESOLVER,
    });
  }

  adrPublishedOf(adr: PlanAdrView, at: string): PlanAdrView {
    return {
      id: adr.id,
      title: adr.title,
      tags: adr.tags,
      body: adr.body,
      pageUrl: adr.pageUrl,
      publishError: null,
      publishedAt: at,
    };
  }

  termPublishedOf(term: PlanDomainTermView, at: string): PlanDomainTermView {
    return {
      id: term.id,
      term: term.term,
      definition: term.definition,
      publishError: null,
      publishedAt: at,
    };
  }

  adrOf(id: string, body: AdrDraftBody, kept: PlanAdrView | null): PlanAdrView {
    return {
      id,
      title: body.title,
      tags: body.tags,
      body: body.body,
      pageUrl: kept?.pageUrl ?? null,
      publishError: null,
      publishedAt: kept?.publishedAt ?? null,
    };
  }

  termOf(id: string, body: DomainTermBody, kept: PlanDomainTermView | null): PlanDomainTermView {
    return {
      id,
      term: body.term,
      definition: body.definition,
      publishError: null,
      publishedAt: kept?.publishedAt ?? null,
    };
  }

  // A question of the planner answered by its owner.
  answeredOf(question: PlanQuestionView, answer: string, at: string): PlanQuestionView {
    return {
      id: question.id,
      runId: question.runId,
      question: question.question,
      recommendation: question.recommendation,
      why: question.why,
      options: question.options,
      status: 'answered',
      answer,
      askedAt: question.askedAt,
      answeredAt: at,
    };
  }

  private ticketWith(
    id: string,
    body: TicketDraftBody,
    position: number,
    publication: TicketPublication,
  ): PlanTicketView {
    const project = this.projectOf(body.projectId);
    return {
      id,
      position,
      origin: publication.origin,
      projectId: body.projectId,
      projectName: project.name,
      codeHostRepo: project.codeHostRepo,
      type: body.type,
      title: body.title,
      impactedService: body.impactedService,
      storyPoints: body.storyPoints,
      priority: body.priority,
      description: body.description,
      blockedBy: body.blockedBy,
      trackerSummary: body.title,
      ticketKey: publication.ticketKey,
      publishError: null,
      publishedAt: publication.publishedAt,
      changedAt: publication.changedAt,
      implementation: {
        state: publication.implementation.state,
        waitingFor: publication.implementation.waitingFor,
        runId: publication.implementation.runId,
        pullRequestId: publication.implementation.pullRequestId,
        pullRequestUrl: publication.implementation.pullRequestUrl,
      },
    };
  }

  // What a ticket draft says, as the body that wrote it.
  private bodyOf(ticket: PlanTicketView): TicketDraftBody {
    return {
      projectId: ticket.projectId,
      type: ticket.type,
      title: ticket.title,
      impactedService: ticket.impactedService,
      storyPoints: ticket.storyPoints,
      priority: ticket.priority,
      description: ticket.description,
      blockedBy: ticket.blockedBy,
      position: ticket.position,
    };
  }

  projectOf(projectId: string): ExampleProject {
    return EXAMPLE_PROJECTS.get(projectId) ?? { name: projectId, codeHostRepo: null };
  }

  private repositoriesOf(projectIds: readonly string[]): PlanRepositoryView[] {
    return projectIds.map((id) => {
      const project = this.projectOf(id);
      return {
        id,
        name: project.name,
        path: null,
        codeHostRepo: project.codeHostRepo,
        enabled: true,
        present: true,
      };
    });
  }

  private ticketCounts(plan: FakePlan): PlanSummaryView['tickets'] {
    return {
      total: plan.tickets.length,
      published: plan.tickets.filter((ticket) => ticket.publishedAt !== null).length,
      changed: plan.tickets.filter((ticket) => ticket.changedAt !== null).length,
      merged: plan.tickets.filter((ticket) => ticket.implementation.state === 'merged').length,
    };
  }

  private openQuestions(plan: FakePlan): number {
    return plan.questions.filter((question) => question.status === 'open').length;
  }

  private publishedCount(
    drafts: readonly { publishedAt: string | null }[],
  ): PlanSummaryView['adrs'] {
    return {
      total: drafts.length,
      published: drafts.filter((draft) => draft.publishedAt !== null).length,
    };
  }

  // The chosen repository, else the plan's first.
  private publishesIn(plan: FakePlan): PlanSummaryView['publishesIn'] {
    const projectId = plan.documentationProjectId ?? plan.projectIds.at(0);
    return projectId === undefined
      ? null
      : { projectId, projectName: this.projectOf(projectId).name };
  }

  // The example's plan: Robin's, of the Builder ticket ACME-101, two ticket drafts, an ADR, a domain
  // term, the planner's first answer and one question open.
  private checkoutPlan(startedAt: Date): FakePlan {
    const ago = (ms: number): string => this.time.isoBefore(startedAt, ms);
    return {
      id: ACME_IDS.checkoutPlan,
      owner: { id: ROBIN_IN_ACME.id, name: EXAMPLE_PERSON.name },
      title: CHECKOUT_PLAN.title,
      summary: CHECKOUT_PLAN.summary,
      status: 'draft',
      epicKey: null,
      createEpic: true,
      projectIds: [ACME_IDS.storefront, ACME_IDS.ledger],
      documentationProjectId: null,
      builderTicket: { id: ACME_IDS.builderCheckout, key: ACME_TICKETS.checkout },
      messages: [
        this.userMessageOf(PLAN_ROW_IDS.brief, CHECKOUT_PLAN.brief, null, ago(3 * DAY_MS)),
        {
          id: PLAN_ROW_IDS.reply,
          role: 'agent',
          content: CHECKOUT_PLAN.reply,
          runId: ACME_IDS.plannerEnded,
          createdAt: ago(3 * DAY_MS - HOUR_MS),
        },
      ],
      questions: [
        {
          id: PLAN_ROW_IDS.question,
          runId: ACME_IDS.plannerEnded,
          question: CHECKOUT_PLAN.question,
          recommendation: CHECKOUT_PLAN.recommendation,
          why: CHECKOUT_PLAN.why,
          options: Array.from(CHECKOUT_PLAN.options),
          status: 'open',
          answer: null,
          askedAt: ago(3 * DAY_MS - HOUR_MS),
          answeredAt: null,
        },
      ],
      tickets: [this.checkoutTicket(), this.ledgerTicket()],
      adrs: [
        this.adrOf(
          PLAN_ROW_IDS.adr,
          {
            title: CHECKOUT_DRAFTS.adrTitle,
            tags: Array.from(CHECKOUT_DRAFTS.adrTags),
            body: CHECKOUT_DRAFTS.adrBody,
          },
          null,
        ),
      ],
      terms: [
        this.termOf(
          PLAN_ROW_IDS.term,
          { term: CHECKOUT_DRAFTS.term, definition: CHECKOUT_DRAFTS.definition },
          null,
        ),
      ],
      implementationRequestedAt: null,
      publishedAt: null,
      planningCostUsd: CHECKOUT_COSTS.planning,
      implementationCostUsd: CHECKOUT_COSTS.implementation,
      createdAt: ago(3 * DAY_MS),
      updatedAt: ago(3 * DAY_MS - HOUR_MS),
    };
  }

  private checkoutTicket(): PlanTicketView {
    return this.newTicketOf(
      PLAN_ROW_IDS.checkoutTicket,
      {
        projectId: ACME_IDS.storefront,
        type: 'story',
        title: CHECKOUT_DRAFTS.checkoutTitle,
        impactedService: CHECKOUT_DRAFTS.checkoutService,
        storyPoints: 5,
        priority: 'High',
        description: CHECKOUT_DRAFTS.checkoutDescription,
        blockedBy: [],
        position: 1,
      },
      1,
    );
  }

  private ledgerTicket(): PlanTicketView {
    return this.newTicketOf(
      PLAN_ROW_IDS.ledgerTicket,
      {
        projectId: ACME_IDS.ledger,
        type: 'task',
        title: CHECKOUT_DRAFTS.ledgerTitle,
        impactedService: CHECKOUT_DRAFTS.ledgerService,
        storyPoints: 3,
        priority: 'Medium',
        description: CHECKOUT_DRAFTS.ledgerDescription,
        blockedBy: [PLAN_ROW_IDS.checkoutTicket],
        position: 2,
      },
      2,
    );
  }
}
