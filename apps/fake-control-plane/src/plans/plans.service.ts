import type {
  AdrDraftBody,
  DomainTermBody,
  TicketDraftBody,
} from '@tillerly/contracts/plans/drafts/drafts.types';
import type {
  CreatePlanBody,
  MessageBody,
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanEpicsView,
  PlanMessageView,
  PlanSummaryView,
  PlanTicketView,
  UpdatePlanBody,
} from '@tillerly/contracts/plans/plans.types';
import type { PlanAssigneesView } from '@tillerly/contracts/reassign/reassign.types';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { ReassignBuilders } from '../reassign/reassign.builders';
import type { SessionStarter } from '../sessions/session-starter.port';
import type { AcmeWorld } from '../world/acme-world';
import { ACME_TRACKER_PROJECT } from '../world/world.constants';
import type { TenantStore } from '../world/tenant.store';
import type { PersonInTenant } from '../world/world.interface';
import type { PlansBuilders } from './plans.builders';
import {
  EXAMPLE_EPICS,
  FIRST_PUBLISHED_KEY,
  PLAN_ID_PREFIXES,
  PLANS_NOT_FOUND,
} from './plans.constants';
import type { BuilderTicketOfPlan, DraftIds, FakePlan, PlansState } from './plans.interface';

// Planning in memory (D172): a write changes the plan and its drafts as its body says, with the
// schemas' rules alone — no plan refused for being published, no draft for its blockers. A turn of
// the planner is a session started; publishing gives each draft a key at once, as if the publisher
// had run.
export class PlansService {
  constructor(
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<PlansState>,
    private readonly builders: PlansBuilders,
    private readonly rows: RowsUtils,
    private readonly sessions: SessionStarter,
    private readonly reassignViews: ReassignBuilders,
  ) {}

  // GET /api/tenants/:tenantId/plans/epics: the example tracker's epics whose summary has the
  // search, case aside.
  epics(search: string): PlanEpicsView {
    return {
      epics: EXAMPLE_EPICS.filter((epic) =>
        epic.summary.toLowerCase().includes(search.toLowerCase()),
      ).map((epic) => ({ key: epic.key, summary: epic.summary })),
      failures: [],
    };
  }

  // GET /api/tenants/:tenantId/plans/:id/assignees: who can take the plan.
  assignees(asker: PersonInTenant, id: string): PlanAssigneesView {
    return this.reassignViews.assigneesOf(this.plan(asker, id), asker.tenant.id);
  }

  list(asker: PersonInTenant): PlanSummaryView[] {
    return this.stateOf(asker)
      .plans.slice()
      .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
      .map((plan) => this.builders.summaryOf(plan, asker.member));
  }

  detail(asker: PersonInTenant, id: string): PlanDetailView {
    return this.builders.detailOf(this.plan(asker, id), asker.member);
  }

  create(asker: PersonInTenant, body: CreatePlanBody): PlanDetailView {
    const at = this.world.now();
    const plan = this.builders.newPlan(
      this.world.nextId(PLAN_ID_PREFIXES.plan),
      { id: asker.member.id, name: asker.user.name },
      body,
      at,
    );
    plan.messages = [this.userMessage(body.brief, null, at)];
    const state = this.stateOf(asker);
    state.plans = state.plans.concat(plan);
    return this.builders.detailOf(plan, asker.member);
  }

  // The plan of its own a ticket started in the Builder is reviewed in (D132): its ticket's summary
  // its title and its brief, its repository the one it starts in.
  ofBuilderTicket(asker: PersonInTenant, ticket: BuilderTicketOfPlan): string {
    const at = this.world.now();
    const plan = this.builders.newPlan(
      this.world.nextId(PLAN_ID_PREFIXES.plan),
      { id: asker.member.id, name: asker.user.name },
      {
        title: ticket.summary,
        projectIds: [ticket.projectId],
        epicKey: null,
        createEpic: false,
        brief: ticket.summary,
        documentationProjectId: null,
      },
      at,
    );
    plan.builderTicket = { id: ticket.id, key: ticket.key };
    plan.messages = [this.userMessage(ticket.summary, null, at)];
    const state = this.stateOf(asker);
    state.plans = state.plans.concat(plan);
    return plan.id;
  }

  update(asker: PersonInTenant, id: string, body: UpdatePlanBody): PlanDetailView {
    const plan = this.plan(asker, id);
    const removed = new Set(body.removeProjectIds ?? []);
    plan.title = body.title ?? plan.title;
    plan.summary = this.rows.patched(body.summary, plan.summary);
    plan.epicKey = this.rows.patched(body.epicKey, plan.epicKey);
    plan.createEpic = body.createEpic ?? plan.createEpic;
    plan.projectIds = Array.from(new Set(plan.projectIds.concat(body.addProjectIds ?? []))).filter(
      (projectId) => !removed.has(projectId),
    );
    plan.documentationProjectId = this.rows.patched(
      body.documentationProjectId,
      plan.documentationProjectId,
    );
    return this.touched(asker, plan);
  }

  remove(asker: PersonInTenant, id: string): void {
    const state = this.stateOf(asker);
    state.plans = this.rows.removed(state.plans, id, PLANS_NOT_FOUND.plan);
  }

  // A message of the owner, the questions it answers answered, and the planner's turn started.
  message(asker: PersonInTenant, id: string, body: MessageBody): PlanDetailView {
    const plan = this.plan(asker, id);
    const at = this.world.now();
    const answers = new Map(body.answers.map((answer) => [answer.questionId, answer.answer]));
    plan.questions = plan.questions.map((question) => {
      const answer = answers.get(question.id);
      return answer === undefined ? question : this.builders.answeredOf(question, answer, at);
    });
    const words = body.content ?? Array.from(answers.values()).join('\n');
    const run = this.sessions.start({
      asker,
      actorType: 'planner',
      projectId: plan.projectIds[0] ?? null,
      planId: plan.id,
      ticketKey: null,
      prompt: words,
    });
    plan.messages = plan.messages.concat(this.userMessage(words, run.id, at));
    return this.touched(asker, plan);
  }

  addTicket(asker: PersonInTenant, planId: string, body: TicketDraftBody): PlanTicketView {
    const plan = this.plan(asker, planId);
    const ticket = this.builders.newTicketOf(
      this.world.nextId(PLAN_ID_PREFIXES.ticket),
      body,
      plan.tickets.length + 1,
    );
    plan.tickets = plan.tickets.concat(ticket);
    this.touched(asker, plan);
    return ticket;
  }

  updateTicket(asker: PersonInTenant, ids: DraftIds, body: TicketDraftBody): PlanTicketView {
    const plan = this.plan(asker, ids.planId);
    const kept = this.rows.found(plan.tickets, ids.id, PLANS_NOT_FOUND.ticket);
    const ticket = this.builders.editedTicketOf(kept, body, this.world.now());
    plan.tickets = this.rows.replaced(plan.tickets, ticket);
    this.touched(asker, plan);
    return ticket;
  }

  removeTicket(asker: PersonInTenant, ids: DraftIds): void {
    const plan = this.plan(asker, ids.planId);
    plan.tickets = this.rows.removed(plan.tickets, ids.id, PLANS_NOT_FOUND.ticket);
    this.touched(asker, plan);
  }

  addAdr(asker: PersonInTenant, planId: string, body: AdrDraftBody): PlanAdrView {
    const plan = this.plan(asker, planId);
    const adr = this.builders.adrOf(this.world.nextId(PLAN_ID_PREFIXES.adr), body, null);
    plan.adrs = plan.adrs.concat(adr);
    this.touched(asker, plan);
    return adr;
  }

  updateAdr(asker: PersonInTenant, ids: DraftIds, body: AdrDraftBody): PlanAdrView {
    const plan = this.plan(asker, ids.planId);
    const kept = this.rows.found(plan.adrs, ids.id, PLANS_NOT_FOUND.adr);
    const adr = this.builders.adrOf(kept.id, body, kept);
    plan.adrs = this.rows.replaced(plan.adrs, adr);
    this.touched(asker, plan);
    return adr;
  }

  removeAdr(asker: PersonInTenant, ids: DraftIds): void {
    const plan = this.plan(asker, ids.planId);
    plan.adrs = this.rows.removed(plan.adrs, ids.id, PLANS_NOT_FOUND.adr);
    this.touched(asker, plan);
  }

  addTerm(asker: PersonInTenant, planId: string, body: DomainTermBody): PlanDomainTermView {
    const plan = this.plan(asker, planId);
    const term = this.builders.termOf(this.world.nextId(PLAN_ID_PREFIXES.term), body, null);
    plan.terms = plan.terms.concat(term);
    this.touched(asker, plan);
    return term;
  }

  updateTerm(asker: PersonInTenant, ids: DraftIds, body: DomainTermBody): PlanDomainTermView {
    const plan = this.plan(asker, ids.planId);
    const kept = this.rows.found(plan.terms, ids.id, PLANS_NOT_FOUND.term);
    const term = this.builders.termOf(kept.id, body, kept);
    plan.terms = this.rows.replaced(plan.terms, term);
    this.touched(asker, plan);
    return term;
  }

  removeTerm(asker: PersonInTenant, ids: DraftIds): void {
    const plan = this.plan(asker, ids.planId);
    plan.terms = this.rows.removed(plan.terms, ids.id, PLANS_NOT_FOUND.term);
    this.touched(asker, plan);
  }

  // Publish: every draft published now, the tickets each given the next key of the tracker.
  publish(asker: PersonInTenant, id: string): void {
    const plan = this.plan(asker, id);
    const at = this.world.now();
    plan.tickets = plan.tickets.map((ticket, index) =>
      this.builders.publishedTicketOf(
        ticket,
        ticket.ticketKey ?? `${ACME_TRACKER_PROJECT}-${FIRST_PUBLISHED_KEY + index}`,
        at,
      ),
    );
    plan.adrs = plan.adrs.map((adr) => this.builders.adrPublishedOf(adr, at));
    plan.terms = plan.terms.map((term) => this.builders.termPublishedOf(term, at));
    plan.status = 'published';
    plan.publishedAt = at;
    this.touched(asker, plan);
  }

  // Implement: asked for, for the plan or one of its tickets; the API's loop queues its resolvers.
  implement(asker: PersonInTenant, id: string, ticketId: string | null): void {
    const plan = this.plan(asker, id);
    const ticket =
      ticketId === null ? null : this.rows.found(plan.tickets, ticketId, PLANS_NOT_FOUND.ticket);
    plan.implementationRequestedAt = this.world.now();
    plan.tickets = plan.tickets.map((kept) =>
      ticket === null || kept.id === ticket.id ? this.builders.waitingTicketOf(kept) : kept,
    );
    this.touched(asker, plan);
  }

  // Reassign: the plan moves to another member of the tenant.
  reassign(asker: PersonInTenant, id: string, memberId: string): void {
    const plan = this.plan(asker, id);
    const member = this.rows.found(
      this.world.membersOf(asker.tenant.id),
      memberId,
      PLANS_NOT_FOUND.member,
    );
    plan.owner = { id: member.id, name: this.world.nameOf(member.userId) };
    this.touched(asker, plan);
  }

  plan(asker: PersonInTenant, id: string): FakePlan {
    return this.rows.found(this.stateOf(asker).plans, id, PLANS_NOT_FOUND.plan);
  }

  private touched(asker: PersonInTenant, plan: FakePlan): PlanDetailView {
    plan.updatedAt = this.world.now();
    return this.builders.detailOf(plan, asker.member);
  }

  private userMessage(content: string, runId: string | null, at: string): PlanMessageView {
    return this.builders.userMessageOf(
      this.world.nextId(PLAN_ID_PREFIXES.message),
      content,
      runId,
      at,
    );
  }

  private stateOf(asker: PersonInTenant): PlansState {
    return this.store.of(asker.tenant.id);
  }
}
