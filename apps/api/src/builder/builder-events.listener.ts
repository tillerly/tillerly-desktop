import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import { DomainEventsService } from '../domain-events/domain-events.service';
import { ErrorUtils } from '../common/utils/error.utils';
import { PlanImplementationService } from '../plans/implementation/plan-implementation.service';
import { PlansService } from '../plans/plans.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { BuilderTicketRepository } from './builder-ticket.repository';
import type { BuilderReaction, BuilderTicketRecord } from './builder.interface';
import type { RunEvent } from './builder.types';
import { PlannedTicketsService } from './planned-tickets.service';
import { BuilderFlowUtils } from './utils/builder-flow.utils';
import type { TenantRef } from '../tenancy/tenancy.interface';

// Moves the Steps of the Builder tickets from the facts of the other contexts, delivered by the
// outbox. A fact about no Builder ticket moves nothing; a fact delivered twice moves nothing the
// second time (BuilderFlowUtils compares it with the Steps). A failure leaves the fact pending in
// the outbox, which delivers it again.
@Injectable()
export class BuilderEventsListener implements OnModuleInit {
  // Which Builder ticket a run is about: the planner and the publisher work on its plan, the
  // resolver on its ticket, which the run's subject names.
  private readonly ticketOfRun: Record<
    ActorType,
    (stored: RunEvent) => Promise<BuilderTicketRecord | null>
  > = {
    planner: (stored) => this.ofPlan(stored, stored.event.payload.planId),
    publisher: (stored) => this.ofPlan(stored, stored.event.payload.planId),
    resolver: (stored) => this.ofKey(stored, stored.subjectKey),
    triage: () => Promise.resolve(null),
  };

  constructor(
    private readonly events: DomainEventsService,
    private readonly tickets: BuilderTicketRepository,
    private readonly flow: BuilderFlowUtils,
    private readonly plans: PlansService,
    private readonly implementation: PlanImplementationService,
    private readonly planned: PlannedTicketsService,
    private readonly deliveryTickets: TicketQueriesService,
    private readonly errors: ErrorUtils,
  ) {}

  onModuleInit(): void {
    this.events.on('RunQueued', async (stored) => {
      await this.enterQueued(stored);
      await this.react(this.ticketOfRun[stored.event.payload.actorType](stored), (ticket) =>
        this.flow.onRunQueued(ticket, stored.event.payload),
      );
    });
    this.events.on('RunStarted', (stored) =>
      this.react(this.ticketOfRun[stored.event.payload.actorType](stored), (ticket) =>
        this.flow.onRunStarted(ticket, stored.event.payload),
      ),
    );
    this.events.on('RunFinished', (stored) =>
      this.react(this.ticketOfRun[stored.event.payload.actorType](stored), (ticket) =>
        this.flow.onRunFinished(ticket, stored.event.payload),
      ),
    );
    // A Builder ticket's own plan moves its Steps; a plan of Plans puts its tickets in (D80).
    this.events.on('ImplementationRequested', async ({ tenantId, event }) => {
      await this.react(this.ofPlan({ tenantId }, event.payload.planId), async (ticket) =>
        this.flow.onImplementationRequested(ticket, {
          ticketChanged: await this.ticketChanged({ tenantId }, event.payload.planId),
        }),
      );
      await this.planned.enterPlan({ tenantId }, event.payload.planId);
    });
    this.events.on('PlanPublished', ({ tenantId, event }) =>
      this.react(this.ofPlan({ tenantId }, event.payload.planId), (ticket) =>
        this.flow.onPlanPublished(ticket),
      ),
    );
    this.events.on('PlanPublishFailed', ({ tenantId, event }) =>
      this.react(this.ofPlan({ tenantId }, event.payload.planId), (ticket) =>
        this.flow.onPlanPublishFailed(ticket),
      ),
    );
    this.events.on('TicketStatusChanged', ({ tenantId, subjectKey, event }) =>
      this.react(this.ofKey({ tenantId }, subjectKey), (ticket) =>
        this.flow.onTicketStatusChanged(ticket, event.payload.status),
      ),
    );
    this.events.on('HeadCommitChanged', ({ tenantId, subjectKey, event }) =>
      this.react(this.ofKey({ tenantId }, subjectKey), async (ticket) =>
        this.flow.onHeadCommitChanged(ticket, {
          commit: event.payload.commit,
          headCommit: await this.headCommitOf({ tenantId }, event.payload.projectId, ticket.key),
        }),
      ),
    );
    this.events.on('BuildChanged', ({ tenantId, subjectKey, event }) =>
      this.react(this.ofKey({ tenantId }, subjectKey), (ticket) =>
        this.flow.onBuildChanged(ticket, event.payload.commit, event.payload.state),
      ),
    );
  }

  // A session queued on a ticket of a plan (Start now, or one published since Implement): the ticket
  // enters the Builder first, so that the session's facts find it (D80).
  private async enterQueued({ tenantId, subjectKey, event }: RunEvent): Promise<void> {
    if (event.payload.planTicketId === null || subjectKey === null) {
      return;
    }
    await this.planned.enterKey({ tenantId }, subjectKey);
  }

  private async react(
    found: Promise<BuilderTicketRecord | null>,
    reactionOf: (ticket: BuilderTicketRecord) => BuilderReaction | Promise<BuilderReaction>,
  ): Promise<void> {
    const ticket = await found;
    if (ticket === null) {
      return;
    }
    const reaction = await reactionOf(ticket);
    await this.tickets.apply({ ticket, reaction, at: new Date() });
    await this.requestImplementation(ticket, reaction);
  }

  // Once T1 is published, the Builder asks Planning to implement it. A refusal (a repository turned
  // off) is the resolve Step's failure, which the box shows.
  private async requestImplementation(
    ticket: BuilderTicketRecord,
    { requestImplementation }: BuilderReaction,
  ): Promise<void> {
    if (!requestImplementation || ticket.planId === null) {
      return;
    }
    await this.implementation.request(ticket.owner, ticket.planId).catch((error: unknown) =>
      this.tickets.apply({
        ticket,
        reaction: {
          changes: [
            { step: 'resolve', state: 'failed', detail: { error: this.errors.messageOf(error) } },
          ],
        },
        at: new Date(),
      }),
    );
  }

  private async ticketChanged(tenant: TenantRef, planId: string): Promise<boolean> {
    const plan = await this.plans.getOrThrow(tenant, planId);
    return plan.tickets.some((ticket) => ticket.origin === 'imported' && ticket.changedAt !== null);
  }

  // The commit its Delivery ticket's pull request is at now; null when it has none, or no resolver holds
  // the key any more.
  private async headCommitOf(
    tenant: TenantRef,
    projectId: string,
    key: string,
  ): Promise<string | null> {
    return (await this.deliveryTickets.findByKey(tenant, { projectId, key }))?.headCommit ?? null;
  }

  private ofPlan(tenant: TenantRef, planId: string | null): Promise<BuilderTicketRecord | null> {
    return planId ? this.tickets.findByPlanId(tenant, planId) : Promise.resolve(null);
  }

  // The Builder ticket of a Delivery ticket's key: one of each per organization (D61), whichever
  // member's project the Delivery ticket is held on.
  private ofKey(tenant: TenantRef, key: string | null): Promise<BuilderTicketRecord | null> {
    return key ? this.tickets.findByKey(tenant, key) : Promise.resolve(null);
  }
}
