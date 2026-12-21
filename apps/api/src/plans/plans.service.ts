import { Injectable } from '@nestjs/common';
import { MembersService } from '../members/members.service';
import type { CurrentMember } from '../members/members.interface';
import { assertAffectedOr, assertFound, assertNoRefusal } from '../common/assert';
import type { DomainError } from '../common/domain-error';
import type { PageQuery, Page } from '../common/common.types';
import { TicketTrackersService } from '../connectors/trackers/ticket-trackers.service';
import { ProjectQueriesService } from '../projects/project-queries.service';
import { ProjectsService } from '../projects/projects.service';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import { PlanTicketViewsService } from './implementation/plan-ticket-views.service';
import { PlanConversationRepository } from './plan-conversation.repository';
import { PlanMapper } from './plan.mapper';
import { PlanRepository } from './plan.repository';
import { PlanBeingPublished, PlanNotFound, PlanNotYours } from './plans.errors';
import type {
  ImportTicketInput,
  PlannerPlan,
  PlanRecord,
  PlanSummaryRecord,
} from './plans.interface';
import type {
  CreatePlanBody,
  NoticeAuthor,
  UpdatePlanBody,
  PlanDetailView,
  PlanSummaryView,
} from './plans.types';
import { ImportedTicketUtils } from './utils/imported-ticket.utils';
import { PlanRepositoriesUtils } from './utils/plan-repositories.utils';
import { PlanRulesUtils } from './utils/plan-rules.utils';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { OwnershipUtils } from '../tenancy/utils/ownership.utils';

// A plan: its list and its detail, its creation (by the human, or from a ticket of the tracker), its
// change, its deletion, and whose it is. The conversation is PlanConversationService's, the drafts
// PlanDraftsService's, the publishing and the implementation their families'; what the other modules
// read of Planning is PlanQueriesService's. The planner and the human edit the same drafts: the planner
// through the workflow MCP tools, the human from the dashboard.
@Injectable()
export class PlansService {
  constructor(
    private readonly plans: PlanRepository,
    private readonly conversation: PlanConversationRepository,
    private readonly mapper: PlanMapper,
    private readonly projects: ProjectsService,
    private readonly projectQueries: ProjectQueriesService,
    private readonly queue: RunQueueService,
    private readonly runs: RunQueriesService,
    private readonly ticketViews: PlanTicketViewsService,
    private readonly trackers: TicketTrackersService,
    private readonly imports: ImportedTicketUtils,
    private readonly rules: PlanRulesUtils,
    private readonly repositories: PlanRepositoriesUtils,
    private readonly members: MembersService,
    private readonly ownership: OwnershipUtils,
  ) {}

  // A page of the organization's plans (D51, D122), each with its owner and whether the viewer
  // may reassign it.
  async list(viewer: CurrentMember, query: PageQuery): Promise<Page<PlanSummaryView>> {
    const { rows, next } = await this.plans.page(viewer, query);
    return { items: await this.summariesOf(viewer, rows), next };
  }

  // The plan as the dashboard shows it to the viewer.
  async get(viewer: CurrentMember, id: string): Promise<PlanDetailView> {
    const plan = await this.getOrThrow(viewer, id);
    const [[summary], messages, questions, ticketDrafts] = await Promise.all([
      this.summariesOf(viewer, [plan]),
      this.conversation.messages(id),
      this.conversation.questions(id),
      this.ticketViews.of(plan),
    ]);
    return this.mapper.toDetailView(plan, { summary, messages, questions, ticketDrafts });
  }

  // The plan as its planner reads it: its drafts, its questions and its repositories.
  async ofPlanner(tenant: TenantRef, id: string): Promise<PlannerPlan> {
    const plan = await this.getOrThrow(tenant, id);
    const [questions, ticketDrafts] = await Promise.all([
      this.conversation.questions(id),
      this.ticketViews.of(plan),
    ]);
    return this.mapper.toPlannerPlan(plan, { questions, ticketDrafts });
  }

  // A new plan starts with the human's brief, which the planner answers right away. The repository
  // it publishes on, when the human chose one, is one of its repositories.
  async create(input: CreatePlanBody, owner: CurrentMember): Promise<PlanDetailView> {
    await this.projects.assertExist(owner, input.projectIds);
    assertNoRefusal(this.rules.createRefusal(input));
    const id = await this.plans.create({
      owner,
      title: input.title,
      epicKey: input.epicKey ?? null,
      createEpic: input.createEpic,
      projectIds: input.projectIds,
      brief: input.brief,
      documentationProjectId: input.documentationProjectId ?? null,
    });
    await this.queue.enqueuePlanTurn(id, owner);
    return this.get(owner, id);
  }

  // A Jira ticket becomes the only ticket of a new plan, already published. It is read once, now:
  // the planner revises it from a fixed brief, and the publisher runs only when the revision
  // changed it. The id of the plan.
  async importTicket(input: ImportTicketInput): Promise<string> {
    const id = await this.imported(input, this.imports.briefOf(input.key));
    await this.queue.enqueuePlanTurn(id, input.owner);
    return id;
  }

  // The same plan, holding T1 only (the Builder's Start without a plan): implemented as the tracker
  // has it, with no brief and no planner to write to.
  importTicketWithoutRevision(input: ImportTicketInput): Promise<string> {
    return this.imported(input, null);
  }

  private async imported(
    { owner, key, projectId, epicKey, branch }: ImportTicketInput,
    brief: string | null,
  ): Promise<string> {
    const project = await this.projects.getRecord(owner, projectId);
    const { tracker, siteUrl } = this.trackers.siteOf({
      tickets: project.connectors.tickets,
      projectName: project.name,
    });
    const detail = await tracker.ticketDetail(owner, { key, siteUrl });
    return this.plans.createImported({
      owner,
      title: `${key} ${detail.ticket.summary}`,
      epicKey,
      projectId,
      brief,
      ticket: this.imports.toTicket(detail, project.name, branch),
      at: new Date(),
    });
  }

  // The repositories are added and taken out, never replaced, so that a change made meanwhile (the
  // planner's) is kept. The plan keeps one; a repository joins the plan only enabled, and leaves it
  // only without tickets in it; the epic
  // changes only while no ticket is published under it; the repository it publishes on is one of its
  // repositories (PlanRulesUtils). A repository taken out that the plan published on leaves it to
  // none, in the same write. A change of its repositories is told in its conversation, in the same
  // write too: the planner reads it at its next turn, with the repositories as they are then.
  // Only its owner changes a plan: the notice names them.
  async update(viewer: CurrentMember, id: string, input: UpdatePlanBody): Promise<PlanDetailView> {
    const [owner] = await this.members.ownersOf(viewer, [viewer.memberId]);
    await this.change(viewer, id, input, owner.name);
    return this.get(viewer, id);
  }

  // The change itself, as the dashboard and the planner (update_plan) make it, each naming itself as
  // the author of its notice.
  async change(
    viewer: OwnerRef,
    id: string,
    input: UpdatePlanBody,
    author: NoticeAuthor,
  ): Promise<void> {
    const plan = await this.getOwnedOrThrow(viewer, id);
    // A plan's repositories are its owner's projects (D48).
    await this.projects.assertExist(plan.owner, input.addProjectIds ?? []);
    const change = {
      plan,
      addProjectIds: input.addProjectIds ?? [],
      removeProjectIds: input.removeProjectIds ?? [],
      projects: await this.projectQueries.records(plan.owner),
    };
    assertNoRefusal(
      this.rules.changeRefusal({
        plan,
        input,
        repositories: this.repositories.after(change),
        added: this.repositories.addedOf(change),
      }),
    );
    const changed = await this.plans.change(viewer, id, {
      title: input.title,
      summary: input.summary,
      epicKey: input.epicKey,
      createEpic: input.epicKey ? false : input.createEpic,
      addProjectIds: change.addProjectIds,
      removeProjectIds: change.removeProjectIds,
      documentationProjectId: input.documentationProjectId,
      notice: this.repositories.noticeOf(change, author),
    });
    await assertAffectedOr(changed, () => this.whyNotHeld(viewer, id));
  }

  // The repositories the planner names to add (update_plan), by the name or the slug of one of the
  // member's projects; none when it names none.
  async repositoriesNamed(
    viewer: OwnerRef,
    id: string,
    names: readonly string[],
  ): Promise<string[]> {
    const plan = await this.getOwnedOrThrow(viewer, id);
    const projects = await this.projectQueries.records(plan.owner);
    const named = { projects, matches: this.repositories.matchesOf(projects, names) };
    assertNoRefusal(this.rules.namesRefusal(named));
    return this.repositories.namedIds(named.matches);
  }

  // Deleting a plan from Plans: its owner's, and never the plan of a Builder ticket, which goes with
  // its cancel (discard). One reassigned or deleted after it was read is refused, as a fresh read
  // would have.
  async delete(viewer: OwnerRef, id: string): Promise<void> {
    const plan = await this.getOwnedOrThrow(viewer, id);
    assertNoRefusal(this.rules.deleteRefusal({ plan }));
    await this.queue.cancelPlanRuns(viewer, id);
    await assertAffectedOr(await this.plans.delete(viewer, id), () => this.whyNotHeld(viewer, id));
  }

  // A plan deleted with what owns it (a Builder ticket cancelled): its sessions stop and it goes; one
  // already gone is no refusal, so that a cancel can be repeated. Both hold its owner: a plan
  // reassigned meanwhile, its sessions with it, is its new owner's.
  async discard(owner: OwnerRef, id: string): Promise<void> {
    await this.queue.cancelPlanRuns(owner, id);
    await this.plans.delete(owner, id);
  }

  // A plan of another organization is not found (D40).
  async getOrThrow(tenant: TenantRef, id: string): Promise<PlanRecord> {
    return assertFound(await this.plans.findById(tenant, id), () => new PlanNotFound(id));
  }

  // Why a write of the plan its owner asked matched nothing: read again, it is gone, another
  // member's — a Reassign moved it — or being published, as a fresh read would have said.
  async whyNotHeld(
    viewer: OwnerRef,
    id: string,
    publishing: DomainError = new PlanBeingPublished(),
  ): Promise<DomainError> {
    const plan = await this.plans.findById(viewer, id);
    return this.rules.heldRefusal({ id, viewer, plan, publishing });
  }

  // A plan the viewer may change: theirs; another member's is refused PLAN_NOT_YOURS. A
  // plan's owner changes only with Reassign, which must then hold it in the writes.
  async getOwnedOrThrow(viewer: OwnerRef, id: string): Promise<PlanRecord> {
    const plan = await this.getOrThrow(viewer, id);
    assertNoRefusal(
      this.ownership.refusalOf(
        { ownerId: plan.owner.memberId, viewer },
        { missing: () => new PlanNotFound(id), another: () => new PlanNotYours(plan.title) },
      ),
    );
    return plan;
  }

  // Each plan with its sessions' facts, its open questions, its merged tickets, its owner and whether
  // the viewer may reassign it, each read for the whole list at once (D122): a statement per plan
  // took the pool whole.
  private async summariesOf(
    viewer: CurrentMember,
    plans: readonly PlanSummaryRecord[],
  ): Promise<PlanSummaryView[]> {
    const ownerIds = plans.map((plan) => plan.owner.memberId);
    const [runs, openQuestions, mergedTickets, owners, reassignable] = await Promise.all([
      this.runs.planRunFactsOf(plans.map((plan) => this.mapper.toPlanTickets(plan))),
      this.conversation.openQuestionCounts(plans.map((plan) => plan.id)),
      this.ticketViews.mergedCountsOf(viewer, plans),
      this.members.ownersOf(viewer, ownerIds),
      this.members.reassignableOwners(viewer, ownerIds),
    ]);
    return plans.map((plan, index) =>
      this.mapper.toSummary(plan, {
        runs: runs[index],
        openQuestions: openQuestions[index],
        mergedTickets: mergedTickets[index],
        owner: owners[index],
        reassignable: reassignable[index],
      }),
    );
  }
}
