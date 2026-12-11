import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertFoundOr, assertFound, assertNoRefusal } from '../../common/assert';
import { HumanActionsService } from '../../work/human-actions/human-actions.service';
import { PlanDraftRepository } from './plan-draft.repository';
import { PlanTicketViewsService } from '../implementation/plan-ticket-views.service';
import { PlanPublishingRepository } from '../publishing/plan-publishing.repository';
import { PlanBeingPublished } from '../plans.errors';
import type { PlanRecord } from '../plans.interface';
import {
  AdrAlreadyPublished,
  AdrDraftNotFound,
  AdrPublishedAt,
  DomainTermNotFound,
  DomainTermPublished,
  TicketAlreadyPublished,
  TicketDraftNotFound,
  TicketSaveFailed,
} from './drafts.errors';
import type {
  AdrDraftSave,
  DomainTermSave,
  DraftRef,
  LinkRemoval,
  TicketDraftSave,
} from './drafts.interface';
import { PlansService } from '../plans.service';
import { PlanDraftsUtils } from './utils/plan-drafts.utils';
import { PlanTicketRulesUtils } from './utils/plan-ticket-rules.utils';
import { TicketOrderUtils } from './utils/ticket-order.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { PlanAdrView, PlanDomainTermView, PlanTicketView } from '../plans.types';

// The drafts of a plan: its tickets, ADRs and domain terms. A published ticket can be edited too:
// it is marked changed, with every published ticket whose T<N> moves, and publishing again updates
// them on Jira. An ADR or a term already published is changed where it was published.
@Injectable()
export class PlanDraftsService {
  constructor(
    private readonly plans: PlansService,
    private readonly publishing: PlanPublishingRepository,
    private readonly drafts: PlanDraftRepository,
    private readonly ticketViews: PlanTicketViewsService,
    private readonly humanActions: HumanActionsService,
    private readonly order: TicketOrderUtils,
    private readonly ticketRules: PlanTicketRulesUtils,
    private readonly draftRules: PlanDraftsUtils,
  ) {}

  async saveTicket(
    viewer: OwnerRef,
    { planId, id, input }: TicketDraftSave,
  ): Promise<PlanTicketView> {
    const plan = await this.editable(viewer, planId);
    const facts = this.order.factsOf({ plan, id, input });
    assertNoRefusal(this.ticketRules.refusalOf(facts));
    const { existing, position } = facts;
    const changed = Boolean(
      existing?.ticketKey &&
      this.draftRules.publishedTicketChanged({ before: existing, after: { ...input, position } }),
    );
    const placements = this.order.placementsOf(facts);
    const savedId = await assertFoundOr(
      await this.drafts.saveTicket(viewer, {
        planId,
        existingId: existing?.id ?? null,
        data: {
          projectId: input.projectId,
          type: input.type,
          title: input.title,
          impactedService: input.impactedService,
          storyPoints: input.storyPoints,
          priority: input.priority,
          description: input.description,
        },
        position,
        changed,
        blockedBy: input.blockedBy,
        placements,
        at: new Date(),
      }),
      () => this.plans.whyNotHeld(viewer, planId),
    );
    if (existing?.ticketKey) {
      await this.askToRemoveLinks({ plan, ticket: existing, blockedBy: input.blockedBy });
    }
    // Saving a published ticket unchanged leaves nothing to publish.
    if (!existing?.ticketKey || changed || placements.some((placement) => placement.changed)) {
      await this.publishing.reopenIfPublished(planId);
    }
    const views = await this.ticketViews.of(await this.plans.getOrThrow(viewer, planId));
    return assertFound(
      views.find((ticket) => ticket.id === savedId),
      () => new TicketSaveFailed(),
    );
  }

  async deleteTicket(viewer: OwnerRef, { planId, id }: DraftRef): Promise<void> {
    const plan = await this.editable(viewer, planId);
    const ticket = assertFound(
      plan.tickets.find((candidate) => candidate.id === id),
      () => new TicketDraftNotFound(id),
    );
    assertNoRefusal(ticket.ticketKey ? new TicketAlreadyPublished(ticket.ticketKey) : null);
    const placements = this.order.placementsAfterDelete(plan, id);
    await assertAffectedOr(
      await this.drafts.deleteTicket(viewer, { planId, id }, placements, new Date()),
      () => this.plans.whyNotHeld(viewer, planId),
    );
    if (placements.some((placement) => placement.changed)) {
      await this.publishing.reopenIfPublished(planId);
    }
  }

  async saveAdr(viewer: OwnerRef, { planId, id, input }: AdrDraftSave): Promise<PlanAdrView> {
    const plan = await this.editable(viewer, planId);
    const existing = id
      ? assertFound(
          plan.adrs.find((adr) => adr.id === id),
          () => new AdrDraftNotFound(id),
        )
      : undefined;
    assertNoRefusal(existing?.pageUrl ? new AdrPublishedAt(existing.pageUrl) : null);
    const savedId = await assertFoundOr(
      await this.drafts.saveAdr(viewer, planId, existing?.id ?? null, input),
      () => this.plans.whyNotHeld(viewer, planId),
    );
    await this.publishing.reopenIfPublished(planId);
    return {
      id: savedId,
      title: input.title,
      tags: input.tags,
      body: input.body,
      pageUrl: null,
      publishError: null,
      publishedAt: null,
    };
  }

  async deleteAdr(viewer: OwnerRef, { planId, id }: DraftRef): Promise<void> {
    const plan = await this.editable(viewer, planId);
    const adr = assertFound(
      plan.adrs.find((candidate) => candidate.id === id),
      () => new AdrDraftNotFound(id),
    );
    assertNoRefusal(adr.pageUrl ? new AdrAlreadyPublished() : null);
    await assertAffectedOr(await this.drafts.deleteAdr(viewer, { planId, id }), () =>
      this.plans.whyNotHeld(viewer, planId),
    );
  }

  // Saving a term the plan already drafts, by its name, updates that draft.
  async saveDomainTerm(
    viewer: OwnerRef,
    { planId, id, input }: DomainTermSave,
  ): Promise<PlanDomainTermView> {
    const plan = await this.editable(viewer, planId);
    const existing = id
      ? assertFound(
          plan.domainTerms.find((term) => term.id === id),
          () => new DomainTermNotFound(id),
        )
      : plan.domainTerms.find(
          (term) => term.term.toLowerCase() === input.term.toLowerCase() && !term.publishedAt,
        );
    assertNoRefusal(existing?.publishedAt ? new DomainTermPublished() : null);
    const savedId = await assertFoundOr(
      await this.drafts.saveDomainTerm(viewer, planId, existing?.id ?? null, input),
      () => this.plans.whyNotHeld(viewer, planId),
    );
    await this.publishing.reopenIfPublished(planId);
    return {
      id: savedId,
      term: input.term,
      definition: input.definition,
      publishError: null,
      publishedAt: null,
    };
  }

  async deleteDomainTerm(viewer: OwnerRef, { planId, id }: DraftRef): Promise<void> {
    const plan = await this.editable(viewer, planId);
    const term = assertFound(
      plan.domainTerms.find((candidate) => candidate.id === id),
      () => new DomainTermNotFound(id),
    );
    assertNoRefusal(term.publishedAt ? new DomainTermPublished() : null);
    await assertAffectedOr(await this.drafts.deleteDomainTerm(viewer, { planId, id }), () =>
      this.plans.whyNotHeld(viewer, planId),
    );
  }

  // The drafts of a plan being published are the publisher's until it ends.
  // A draft id of the route is looked up among the drafts of a plan read in its organization: the
  // repository's writes by draft id are reached only through it (D40).
  // A draft is changed by the plan's owner only, and not while it is being published.
  private async editable(viewer: OwnerRef, planId: string): Promise<PlanRecord> {
    const plan = await this.plans.getOwnedOrThrow(viewer, planId);
    assertNoRefusal(plan.status === 'publishing' ? new PlanBeingPublished() : null);
    return plan;
  }

  // The publisher adds the new blocking links, but never deletes anything on Jira: the human
  // removes the links the plan no longer has.
  private async askToRemoveLinks({ plan, ticket, blockedBy }: LinkRemoval): Promise<void> {
    const removed = ticket.blockedBy.filter((blockerId) => !blockedBy.includes(blockerId));
    for (const blockerId of removed) {
      const blocker = plan.tickets.find((candidate) => candidate.id === blockerId);
      if (blocker?.ticketKey && ticket.ticketKey) {
        await this.humanActions.add({
          owner: plan.owner,
          projectId: ticket.projectId,
          actorType: null,
          slot: null,
          ticketKey: ticket.ticketKey,
          message: `remove the link "${blocker.ticketKey} blocks ${ticket.ticketKey}" on the tracker: the plan "${plan.title}" no longer has it`,
        });
      }
    }
  }
}
