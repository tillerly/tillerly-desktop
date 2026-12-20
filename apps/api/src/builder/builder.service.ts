import type { PeriodWindow } from '../common/common.interface';
import { Injectable } from '@nestjs/common';
import { MembersService } from '../members/members.service';
import type { CurrentMember } from '../members/members.interface';
import { assertAffected, assertAffectedOr, assertFound, assertNoRefusal } from '../common/assert';
import { DomainEventsService } from '../domain-events/domain-events.service';
import { PlanImplementationService } from '../plans/implementation/plan-implementation.service';
import { PlansService } from '../plans/plans.service';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { PullRequestSyncService } from '../work/pull-request-sync/pull-request-sync.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { TicketsService } from '../work/tickets/tickets.service';
import { BuilderTicketMapper } from './builder-ticket.mapper';
import { BuilderTicketRepository } from './builder-ticket.repository';
import { START_MODE, TIMELINE_EVENTS, TIMELINE_LIMIT } from './builder.constants';
import {
  AlreadyInBuilder,
  BuilderTicketMerged,
  BuilderTicketNotFound,
  BuilderTicketNotYours,
  PullRequestNotChecked,
  QaNotReady,
} from './builder.errors';
import type {
  BoundStart,
  BuilderReassignment,
  CancelRelease,
  BuilderTicketRecord,
  BuilderTicketRef,
  MergedBuilderTicket,
  StartStrategy,
} from './builder.interface';
import type {
  BuilderTicketOrigin,
  BuilderTicketsQuery,
  StartBuilderTicketBody,
  StartMode,
  BuilderTicketDetailView,
  BuilderTicketView,
} from './builder.types';
import { ProjectTicketsService } from './project-tickets/project-tickets.service';
import { BuilderFlowUtils } from './utils/builder-flow.utils';
import { StepSessionUtils } from './utils/step-session.utils';
import { ErrorUtils } from '../common/utils/error.utils';
import type { MemberFigure, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { OwnershipUtils } from '../tenancy/utils/ownership.utils';

// The Builder's use cases: a ticket of the member's projects put in the flow, its QA, its cancellation. The Steps
// move by themselves from the facts of the other contexts (BuilderEventsListener).
@Injectable()
export class BuilderService {
  // With a plan, the planner reviews T1 first: its first turn is queued with the plan. Without, there
  // is no revision: the plan holds T1 as the tracker has it, and its implementation is requested at
  // once.
  private readonly starts: Record<StartMode, StartStrategy> = {
    withPlan: {
      importPlan: (input) => this.plans.importTicket(input),
      afterPlan: () => Promise.resolve(),
    },
    withoutPlan: {
      importPlan: (input) => this.plans.importTicketWithoutRevision(input),
      afterPlan: (start) => this.implementAtOnce(start),
    },
  };

  // What a cancel does besides taking the ticket out, by how it came in. Started: its plan goes, with
  // its sessions, once the ticket is out (the plan's row refuses going before). Planned (D80): its
  // plan ticket is withdrawn from the implementation first, so that the implementation does not put
  // it back meanwhile, and restored when the ticket does not go out; once out, its sessions not
  // claimed yet stop, and the plan keeps it, to Start again.
  private readonly releases: Record<BuilderTicketOrigin, CancelRelease> = {
    started: {
      before: () => Promise.resolve(),
      refused: () => Promise.resolve(),
      after: (viewer, ticket) => this.discardPlan(viewer, ticket),
    },
    planned: {
      before: (viewer, ticket, at) => this.withdraw(viewer, ticket, at),
      refused: (viewer, ticket, at) => this.restore(viewer, ticket, at),
      after: (viewer, ticket) => this.stopPlannedRuns(viewer, ticket),
    },
  };

  constructor(
    private readonly tickets: BuilderTicketRepository,
    private readonly mapper: BuilderTicketMapper,
    private readonly flow: BuilderFlowUtils,
    private readonly projectTickets: ProjectTicketsService,
    private readonly plans: PlansService,
    private readonly implementation: PlanImplementationService,
    private readonly events: DomainEventsService,
    private readonly deliveryTickets: TicketsService,
    private readonly deliveredTickets: TicketQueriesService,
    private readonly humanActions: HumanActionsService,
    private readonly queue: RunQueueService,
    private readonly pullRequests: PullRequestSyncService,
    private readonly ownership: OwnershipUtils,
    private readonly errors: ErrorUtils,
    private readonly members: MembersService,
    private readonly runs: RunQueriesService,
    private readonly stepSessions: StepSessionUtils,
  ) {}

  // The organization's Builder tickets (D51), each with its owner and whether the viewer may
  // reassign it.
  async list(viewer: CurrentMember, { status }: BuilderTicketsQuery): Promise<BuilderTicketView[]> {
    return this.viewsOf(viewer, await this.tickets.list(viewer, status));
  }

  async get(viewer: CurrentMember, id: string): Promise<BuilderTicketDetailView> {
    const ticket = await this.getOrThrow(viewer, id);
    const [[view], events] = await Promise.all([
      this.viewsOf(viewer, [ticket]),
      this.events.timelineOf(ticket, ticket.key, TIMELINE_EVENTS, TIMELINE_LIMIT),
    ]);
    return this.mapper.toDetail(view, events);
  }

  // Start Workflow, or Start without a plan (START_MODE). The ticket is not in the Builder yet and
  // passes the checks of Start (ProjectTicketsService.admit). Its row is written before its plan, so
  // that of two Starts of one key only one creates a plan; a plan that cannot be created removes the
  // row again.
  async start(
    input: StartBuilderTicketBody,
    owner: CurrentMember,
  ): Promise<BuilderTicketDetailView> {
    const strategy = this.starts[START_MODE[`${input.withPlan}`]];
    assertNoRefusal(
      (await this.tickets.findByKey(owner, input.key)) ? new AlreadyInBuilder(input.key) : null,
    );
    assertNoRefusal(
      await this.deliveryTickets.startRefusal(owner, {
        projectId: input.projectId,
        key: input.key,
      }),
    );
    const { project, ticket } = await this.projectTickets.admit(input, owner);
    const id = assertFound(
      await this.tickets.create({
        owner,
        key: input.key,
        summary: ticket.summary,
        projectId: project.id,
        origin: 'started',
        planTicketId: null,
      }),
      () => new AlreadyInBuilder(input.key),
    );
    const planId = await strategy
      .importPlan({
        owner,
        key: input.key,
        projectId: project.id,
        epicKey: ticket.parentKey,
        branch: input.branch ?? null,
      })
      .catch(async (error: unknown) => {
        await this.tickets.delete(owner, id);
        return Promise.reject(error);
      });
    await this.tickets.bindPlan(id, planId);
    await strategy.afterPlan({ id, planId, owner });
    await this.humanActions.ticketStarted(owner, { projectId: project.id, key: input.key });
    return this.get(owner, id);
  }

  // QA is done on the commit whose build is green, by the ticket's owner only, held in its write:
  // a ticket reassigned meanwhile is no longer theirs.
  async qaDone(viewer: CurrentMember, id: string): Promise<BuilderTicketDetailView> {
    const ticket = await this.getOwnedOrThrow(viewer, id);
    assertNoRefusal(this.flow.qaReady(ticket) ? null : new QaNotReady(ticket.key));
    assertAffected(
      await this.tickets.applyOwn(viewer, {
        ticket,
        reaction: this.flow.onQaDone(ticket),
        at: new Date(),
      }),
      () => new BuilderTicketNotYours(ticket.key),
    );
    return this.get(viewer, id);
  }

  // A ticket is cancelled until it is merged, so that it can start again, and only by the member who
  // started it (D50). Its pull request is read first, alone, as the next sync would: a merge the sync
  // has not seen yet refuses the cancel, as one it has seen does — a merge since the ticket started,
  // never one of a lifecycle before — and a code host that does not answer refuses it too
  // (PULL_REQUEST_NOT_CHECKED), rather than guess. Leaving the Builder is the decision: a conditional
  // delete by its owner, which a merge recorded at the same instant wins, and after which the facts
  // of what stops move nothing — a planned ticket withdrawn from its plan's implementation first
  // (releases). Then its resolvers' ticket is released first, so that no session claims, follows up
  // or closes it any more (KEPT_STATUSES); then the sessions on that ticket (a review, a resumption)
  // stop; then a started ticket's plan goes, with its sessions (the planner's, the publisher's, the
  // resolver's on T1). Each is a no-op on what is already done, and a plan deleted meanwhile is no
  // refusal. Its branch, its pull request and its status on the tracker are left as they are.
  async cancel(viewer: OwnerRef, id: string): Promise<void> {
    const ticket = await this.getOwnedOrThrow(viewer, id);
    const delivery = { projectId: ticket.projectId, key: ticket.key };
    await this.pullRequests
      .refresh(viewer, delivery)
      .catch((error: unknown) =>
        Promise.reject(new PullRequestNotChecked(ticket.key, this.errors.messageOf(error))),
      );
    const delivered = await this.deliveredTickets.findByKey(viewer, delivery);
    assertNoRefusal(
      this.flow.mergedSinceStart(ticket, delivered) ? new BuilderTicketMerged(ticket.key) : null,
    );
    const release = this.releases[ticket.origin];
    const at = new Date();
    await release.before(viewer, ticket, at);
    await assertAffectedOr(await this.tickets.deleteCancellable(viewer, id), async () => {
      await release.refused(viewer, ticket, at);
      return this.whyNotCancelled(viewer, ticket);
    });
    await this.deliveryTickets.cancel(viewer, delivery);
    await this.queue.cancelTicketRuns(viewer, delivery);
    await release.after(viewer, ticket);
  }

  // A plan's open Builder tickets, the member's (Reassign). Read in the transaction open in the call.
  async openOfPlan(owner: OwnerRef, planId: string): Promise<BuilderTicketRecord[]> {
    return this.tickets.openOfPlan(owner, planId);
  }

  async activeOf(owner: OwnerRef): Promise<BuilderTicketRecord[]> {
    return this.tickets.activeOf(owner);
  }

  // How many each member of the organization has active: Settings › Teams.
  async countActiveOfMembers(tenant: TenantRef): Promise<MemberFigure[]> {
    return this.tickets.countActiveOfMembers(tenant);
  }

  // The organization's Builder tickets merged in the window (Outcomes, D149).
  async mergedWithin(tenant: TenantRef, window: PeriodWindow): Promise<MergedBuilderTicket[]> {
    return this.tickets.mergedWithin(tenant, window);
  }

  // The Builder tickets of these keys, by their ids: a worktree's ticket opened from Settings › Worktrees.
  async refsOf(tenant: TenantRef, keys: readonly string[]): Promise<BuilderTicketRef[]> {
    return this.tickets.refsOf(tenant, keys);
  }

  // They move with their plan to another member (Reassign, D59), each told on its timeline.
  async reassign(reassignment: BuilderReassignment): Promise<void> {
    await this.tickets.reassign(reassignment);
  }

  // Its own plan goes with a started ticket; a ticket with none has nothing to discard.
  private async discardPlan(viewer: OwnerRef, { planId }: BuilderTicketRecord): Promise<void> {
    if (planId === null) return;
    await this.plans.discard(viewer, planId);
  }

  // Its ticket of a plan of Plans (D80) is withdrawn, restored and its sessions stopped; a started
  // ticket has none.
  private async withdraw(
    viewer: OwnerRef,
    { planTicket }: BuilderTicketRecord,
    at: Date,
  ): Promise<void> {
    if (planTicket === null) return;
    await this.implementation.withdraw(
      viewer,
      { planId: planTicket.planId, ticketId: planTicket.id },
      at,
    );
  }

  private async restore(
    viewer: OwnerRef,
    { planTicket }: BuilderTicketRecord,
    at: Date,
  ): Promise<void> {
    if (planTicket === null) return;
    await this.implementation.restore(
      viewer,
      { planId: planTicket.planId, ticketId: planTicket.id },
      at,
    );
  }

  private async stopPlannedRuns(
    viewer: OwnerRef,
    { planTicket }: BuilderTicketRecord,
  ): Promise<void> {
    if (planTicket === null) return;
    await this.queue.cancelPlanTicketRuns(viewer, planTicket.id);
  }

  // Started without a plan: plan and publish are skipped before the implementation is requested, so
  // that its facts find them skipped; its resolver session is the member's Start (manual). A refusal (a repository turned off, no resolver) removes the
  // Builder ticket and its plan again, and answers.
  private async implementAtOnce({ id, planId, owner }: BoundStart): Promise<void> {
    const ticket = await this.getOrThrow(owner, id);
    await this.tickets.apply({
      ticket,
      reaction: this.flow.onStartedWithoutPlan(ticket),
      at: new Date(),
    });
    await this.implementation.requestAtStart(owner, planId).catch(async (error: unknown) => {
      await this.tickets.delete(owner, id);
      await this.plans.delete(owner, planId);
      return Promise.reject(error);
    });
  }

  // Each ticket with its current Step, its Delivery ticket — the one of its key in the organization
  // (D61), on whichever member's project it is held —, its owner, whether the viewer may reassign
  // it, and the active sessions its Steps wait on (D219): each read for the whole list at once.
  private async viewsOf(
    viewer: CurrentMember,
    tickets: readonly BuilderTicketRecord[],
  ): Promise<BuilderTicketView[]> {
    const ownerIds = tickets.map((ticket) => ticket.owner.memberId);
    const [held, owners, reassignable, sessions] = await Promise.all([
      this.deliveredTickets.sessionsByKeys(
        viewer,
        tickets.map((ticket) => ticket.key),
      ),
      this.members.ownersOf(viewer, ownerIds),
      this.members.reassignableOwners(viewer, ownerIds),
      this.runs.activeOfBuilderTickets(viewer, this.stepSessions.refsOf(tickets)),
    ]);
    return tickets.map((ticket, index) =>
      this.mapper.toView(ticket, {
        currentStep: this.flow.currentStep(ticket),
        deliveryTicket: this.mapper.toDeliveryRef(
          held.find((candidate) => candidate.key === ticket.key),
        ),
        owner: owners[index],
        reassignable: reassignable[index],
        steps: this.stepSessions.shownStepsOf(ticket, sessions),
      }),
    );
  }

  // A second cancel of the same ticket (a double click, two tabs) finds it gone; only one still in
  // the Builder was refused for being merged.
  private async whyNotCancelled(
    tenant: TenantRef,
    ticket: BuilderTicketRecord,
  ): Promise<BuilderTicketMerged> {
    assertFound(
      await this.tickets.findById(tenant, ticket.id),
      () => new BuilderTicketNotFound(ticket.id),
    );
    return new BuilderTicketMerged(ticket.key);
  }

  private async getOrThrow(tenant: TenantRef, id: string): Promise<BuilderTicketRecord> {
    return assertFound(
      await this.tickets.findById(tenant, id),
      () => new BuilderTicketNotFound(id),
    );
  }

  // A Builder ticket the viewer may act on: theirs — its cancel, its QA. Its owner changes with
  // Reassign (D59): the cancel's delete and the QA's write hold it.
  private async getOwnedOrThrow(viewer: OwnerRef, id: string): Promise<BuilderTicketRecord> {
    const ticket = await this.getOrThrow(viewer, id);
    assertNoRefusal(
      this.ownership.refusalOf(
        { ownerId: ticket.owner.memberId, viewer },
        {
          missing: () => new BuilderTicketNotFound(id),
          another: () => new BuilderTicketNotYours(ticket.key),
        },
      ),
    );
    return ticket;
  }
}
