import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { assertAffectedOr, assertFound, assertNoRefusal } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import { ResolversNeedEnabledProject } from '../../projects/projects.errors';
import { RunQueueService } from '../../runs/queue/run-queue.service';
import type { PlanOfTenant } from '../plans.interface';
import { PlansService } from '../plans.service';
import {
  IMPLEMENTATION_TRIGGER,
  PLAN_IMPLEMENTATION,
  PLAN_IMPLEMENTATION_MS,
  START_TRIGGER,
} from './implementation.constants';
import type { RunTrigger } from '../../runs/runs.types';
import {
  PlanNotPublished,
  PlanTicketNotFound,
  ProjectOfTicketDisabled,
  TicketNotPublished,
} from './implementation.errors';
import type { ImplementationRequest } from './implementation.interface';
import { PlanImplementationRepository } from './plan-implementation.repository';
import { PlanTicketViewsService } from './plan-ticket-views.service';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { TenantPeriodicJob } from '../../tenancy/tenant-periodic-job';
import { TicketsService } from '../../work/tickets/tickets.service';

// Implement: every published ticket of the plan whose blockers are merged gets a resolver session
// in its repository. A session that ends without taking the ticket is not retried by itself.
@Injectable()
export class PlanImplementationService extends TenantPeriodicJob {
  protected readonly loopName = PLAN_IMPLEMENTATION;
  protected readonly logger = new Logger('PlanImplementationService');

  constructor(
    private readonly plans: PlansService,
    private readonly implementation: PlanImplementationRepository,
    private readonly ticketViews: PlanTicketViewsService,
    private readonly queue: RunQueueService,
    private readonly errors: ErrorUtils,
    private readonly deliveryTickets: TicketsService,
  ) {
    super();
  }

  // By the plan's owner only: the resolvers' sessions run as them. Its ready tickets start at once,
  // as the implementation of the plan (IMPLEMENTATION_TRIGGER).
  request(viewer: OwnerRef, planId: string): Promise<void> {
    return this.requestWith(viewer, planId, IMPLEMENTATION_TRIGGER);
  }

  // The same for the plan of a Builder ticket started without a plan: its resolver session is the
  // member's own Start (START_TRIGGER).
  requestAtStart(viewer: OwnerRef, planId: string): Promise<void> {
    return this.requestWith(viewer, planId, START_TRIGGER);
  }

  private async requestWith(viewer: OwnerRef, planId: string, trigger: RunTrigger): Promise<void> {
    const plan = await this.plans.getOwnedOrThrow(viewer, planId);
    const published = plan.tickets.filter((ticket) => ticket.ticketKey);
    assertNoRefusal(published.length === 0 ? new PlanNotPublished() : null);
    const disabled = Array.from(
      new Set(
        published.filter((ticket) => !ticket.project.enabled).map((ticket) => ticket.project.name),
      ),
    );
    assertNoRefusal(
      disabled.length > 0 ? new ResolversNeedEnabledProject(disabled.join(', ')) : null,
    );
    await assertAffectedOr(
      await this.implementation.requestImplementation(viewer, planId, new Date()),
      () => this.plans.whyNotHeld(viewer, planId),
    );
    await this.startReady({ tenantId: viewer.tenantId, planId }, trigger);
  }

  // Starts one ticket now, whatever its blockers: to retry it, to start it early, or to start again
  // one whose Builder ticket was cancelled (D80) — which then enters the Builder again. Refused while a
  // resolver holds it open, before anything is written: it goes on there, by Resume (D58).
  async startTicket(viewer: OwnerRef, { planId, ticketId }: ImplementationRequest): Promise<void> {
    const plan = await this.plans.getOwnedOrThrow(viewer, planId);
    const ticket = assertFound(
      plan.tickets.find((candidate) => candidate.id === ticketId),
      () => new PlanTicketNotFound(ticketId),
    );
    const key = assertFound(ticket.ticketKey, () => new TicketNotPublished());
    assertNoRefusal(
      ticket.project.enabled ? null : new ProjectOfTicketDisabled(ticket.project.name),
    );
    assertNoRefusal(
      await this.deliveryTickets.implementationRefusal(plan.owner, {
        projectId: ticket.projectId,
        key,
      }),
    );
    await assertAffectedOr(
      await this.implementation.restoreImplementation(viewer, planId, ticketId),
      () => this.plans.whyNotHeld(viewer, planId),
    );
    await this.queue.enqueueImplementation({
      owner: plan.owner,
      projectId: ticket.projectId,
      planTicketId: ticket.id,
      trigger: 'manual',
    });
  }

  // Its Builder ticket is being cancelled (D80): the ticket is not started again by the
  // implementation. By the plan's owner, as the Builder ticket's cancel is; the Builder stops its
  // sessions once the ticket is out. Written at `at`, which the cancel's refusal undoes.
  async withdraw(viewer: OwnerRef, request: ImplementationRequest, at: Date): Promise<void> {
    const plan = await this.plans.getOwnedOrThrow(viewer, request.planId);
    assertFound(
      plan.tickets.find((candidate) => candidate.id === request.ticketId),
      () => new PlanTicketNotFound(request.ticketId),
    );
    await assertAffectedOr(
      await this.implementation.withdrawImplementation(
        viewer,
        request.planId,
        request.ticketId,
        at,
      ),
      () => this.plans.whyNotHeld(viewer, request.planId),
    );
  }

  // The cancel of its Builder ticket was refused: its own withdraw is undone, whoever holds the plan
  // now — a Reassign landing between the withdraw and the refusal moved the ticket with its plan, and
  // the ticket is the implementation's again on the new owner's side.
  async restore(tenant: TenantRef, request: ImplementationRequest, at: Date): Promise<void> {
    await this.implementation.undoWithdraw(tenant, request, at);
  }

  // Every plan whose implementation was requested, in every organization: the Builder puts their
  // tickets in its flow once, when the service starts (D80).
  async implementing(): Promise<PlanOfTenant[]> {
    const tenants = await this.implementation.tenantsImplementing();
    const plans = await Promise.all(
      tenants.map((tenant) => this.implementation.implementationRequested(tenant)),
    );
    return plans.flat();
  }

  @Interval(PLAN_IMPLEMENTATION, PLAN_IMPLEMENTATION_MS)
  tick(): Promise<void> {
    return this.runTick();
  }

  protected tenantsWithWork(): Promise<TenantRef[]> {
    return this.implementation.tenantsImplementing();
  }

  protected causeOf(error: unknown): string {
    return this.errors.messageOf(error);
  }

  // The plans of one organization: one that fails is logged, and the next still starts.
  protected async runIn(tenant: TenantRef): Promise<void> {
    for (const plan of await this.implementation.implementationRequested(tenant)) {
      await this.startReady(plan, IMPLEMENTATION_TRIGGER).catch((error: unknown) =>
        this.logger.error(`${this.loopName}: plan ${plan.planId}: ${this.errors.messageOf(error)}`),
      );
    }
  }

  private async startReady({ planId, tenantId }: PlanOfTenant, trigger: RunTrigger): Promise<void> {
    const plan = await this.plans.getOrThrow({ tenantId }, planId);
    const views = await this.ticketViews.of(plan);
    for (const view of views.filter((ticket) => ticket.implementation.state === 'ready')) {
      await this.queue.enqueueImplementation({
        owner: plan.owner,
        projectId: view.projectId,
        planTicketId: view.id,
        trigger,
      });
      this.logger.log(`Started ${view.ticketKey ?? view.id} of the plan "${plan.title}"`);
    }
  }
}
