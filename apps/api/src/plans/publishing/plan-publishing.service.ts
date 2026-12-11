import { Injectable } from '@nestjs/common';
import { assertAffected, assertAffectedOr, assertNoRefusal } from '../../common/assert';
import { TicketTrackersService } from '../../connectors/trackers/ticket-trackers.service';
import { RunQueueService } from '../../runs/queue/run-queue.service';
import { RunQueriesService } from '../../runs/views/run-queries.service';
import { NewTicketFieldsUtils } from '../../runs/utils/new-ticket-fields.utils';
import { PlanAlreadyPublishing } from '../../runs/runs.errors';
import type { ProjectRecord } from '../../projects/projects.interface';
import { PlanDraftRepository } from '../drafts/plan-draft.repository';
import { PlanConversationRepository } from '../plan-conversation.repository';
import { PlanRepository } from '../plan.repository';
import type { PlanRecord, PlanTicketRecord } from '../plans.interface';
import { PlansService } from '../plans.service';
import type { PlanStatus } from '../plans.types';
import { PlanPublishingRepository } from './plan-publishing.repository';
import { PLANNED_LABEL } from './publishing.constants';
import { PublishedDraftNotFound, PublishItemNeeds } from './publishing.errors';
import type {
  PublishErrorRecord,
  PublishPayload,
  PublishRecord,
  PublishTicket,
} from './publishing.interface';
import type { PublishItem, PublishPlanBody } from './publishing.types';
import { DocumentationUtils } from './utils/documentation.utils';
import { PublishRulesUtils } from './utils/publish-rules.utils';
import { TicketSummaryUtils } from './utils/ticket-summary.utils';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { DateFormatUtils } from '../../common/utils/date-format.utils';

// Publishing a plan: the publisher reads what to publish here, already computed, and records each
// item it published or could not publish. The plan is published when nothing is left.
@Injectable()
export class PlanPublishingService {
  // What the publisher records of each item, and what it needs to tell which one.
  private readonly recorders: Record<
    PublishItem,
    (record: PublishRecord, at: Date) => Promise<string>
  > = {
    epic: async (record) => {
      const epicKey = record.key ?? this.needs('An epic needs its key');
      await this.publishing.recordEpic(record, epicKey);
      return `Epic ${epicKey} recorded`;
    },
    ticket: async (record, at) => {
      const { item, id, key } = record;
      const draftId = this.draftIdOf(item, id);
      const ticketKey = key ?? this.needs('A ticket needs its key on the tracker');
      assertAffected(
        await this.drafts.recordTicketPublished(record, draftId, ticketKey, at),
        () => new PublishedDraftNotFound(item, draftId),
      );
      return `Ticket ${ticketKey} recorded`;
    },
    adr: async (record, at) => {
      const { item, id, url, pageId } = record;
      const draftId = this.draftIdOf(item, id);
      const pageUrl = url ?? this.needs('An ADR needs its page URL');
      assertAffected(
        await this.drafts.recordAdrPublished(
          record,
          draftId,
          { url: pageUrl, pageId: pageId ?? null },
          at,
        ),
        () => new PublishedDraftNotFound(item, draftId),
      );
      return `ADR ${pageUrl} recorded`;
    },
    domain_term: async (record, at) => {
      const { item, id } = record;
      const draftId = this.draftIdOf(item, id);
      assertAffected(
        await this.drafts.recordDomainTermPublished(record, draftId, at),
        () => new PublishedDraftNotFound(item, draftId),
      );
      return 'Domain term recorded';
    },
  };

  constructor(
    private readonly plans: PlansService,
    private readonly planRows: PlanRepository,
    private readonly publishing: PlanPublishingRepository,
    private readonly drafts: PlanDraftRepository,
    private readonly conversation: PlanConversationRepository,
    private readonly queue: RunQueueService,
    private readonly runs: RunQueriesService,
    private readonly ticketFields: NewTicketFieldsUtils,
    private readonly summaries: TicketSummaryUtils,
    private readonly trackers: TicketTrackersService,
    private readonly documentation: DocumentationUtils,
    private readonly rules: PublishRulesUtils,
    private readonly dates: DateFormatUtils,
  ) {}

  // A plan is published once at a time, with tickets, and not while the planner is answering. Its
  // ADRs and domain terms need the pages of the Documentation it publishes on (PublishRulesUtils),
  // unless the human agreed to publish without them: those with no page are then left out.
  // The repository resolved is stored on the plan as it starts publishing: the publisher's session
  // reads that choice, and applies no rule of its own.
  // By the plan's owner only: the publisher runs as them, on their tracker and documentation.
  async start(viewer: OwnerRef, planId: string, body: PublishPlanBody): Promise<void> {
    const plan = await this.plans.getOwnedOrThrow(viewer, planId);
    const publishesIn = this.publishesIn(plan);
    assertNoRefusal(
      this.rules.startRefusal({
        plan,
        publishesIn,
        plannerAnswering: await this.runs.hasActivePlannerTurn(planId),
        withoutDocumentation: body.withoutDocumentation,
      }),
    );
    await assertAffectedOr(
      await this.publishing.startPublishing(viewer, {
        planId,
        documentationProjectId: publishesIn?.id ?? null,
      }),
      () => this.plans.whyNotHeld(viewer, planId, new PlanAlreadyPublishing()),
    );
    // A publisher run refused (one still active, no publisher) leaves nothing publishing the plan.
    await this.queue
      .enqueuePublish(planId, plan.owner)
      .catch((error: unknown) =>
        this.publishing.stopPublishing(planId, plan.status).then(() => Promise.reject(error)),
      );
  }

  // The ADRs and terms its Documentation has no page for are not in it: Publish left them out.
  async payload(tenant: TenantRef, planId: string): Promise<PublishPayload> {
    const plan = await this.plans.getOrThrow(tenant, planId);
    const repository = this.publishesIn(plan);
    const tickets = plan.tickets.map((ticket) =>
      this.publishTicketOf(plan, ticket, [PLANNED_LABEL]),
    );
    const today = this.dates.dayOf(new Date());
    const ticketKeys = plan.tickets.flatMap((ticket) =>
      ticket.ticketKey ? [ticket.ticketKey] : [],
    );
    return {
      plan: {
        id: plan.id,
        title: plan.title,
        summary: plan.summary,
        epic: {
          key: plan.epicKey,
          createNew: !plan.epicKey && plan.createEpic,
          ticketProjectKey: tickets[0]?.ticketProjectKey ?? '',
          siteUrl: tickets[0]?.siteUrl ?? null,
          labels: [],
        },
      },
      documentation: this.documentation.pagesOf(repository),
      tickets,
      adrs: this.documentation.adrsPlaced(plan.adrs, repository).map((adr) => ({
        id: adr.id,
        published: Boolean(adr.pageUrl),
        pageUrl: adr.pageUrl,
        title: adr.title,
        tags: adr.tags,
        body: adr.body,
        date: today,
        ticketKeys,
      })),
      domainTerms: this.documentation.termsPlaced(plan.domainTerms, repository).map((term) => ({
        id: term.id,
        published: Boolean(term.publishedAt),
        term: term.term,
        definition: term.definition,
      })),
    };
  }

  async recordPublished(record: PublishRecord): Promise<string> {
    return this.recorders[record.item](record, new Date());
  }

  // An error of the epic, or of an item the publisher could not name, goes to the conversation.
  async recordError(record: PublishErrorRecord): Promise<string> {
    const { planId, runId, item, id, message } = record;
    if (item === 'epic' || !id) {
      // Tied to the publisher's session: a message of the dashboard with no run is one the planner's
      // next turn reads (TURN_INPUT_ROLES).
      await this.conversation.addMessage({
        planId,
        role: 'system',
        content: `Publishing the epic failed: ${message}`,
        runId,
      });
      return 'Error recorded';
    }
    assertAffected(
      await this.drafts.recordPublishError(item, record, id, message),
      () => new PublishedDraftNotFound(item, id),
    );
    return 'Error recorded';
  }

  // After the publisher: published when nothing is left — the ADRs and terms its Documentation has no
  // page for aside, as Publish left them out —, otherwise publishing again retries the rest.
  // The status a publisher's end leaves the plan in; null when the plan is no longer publishing —
  // finished already, or deleted — so that the end delivered again changes nothing.
  async finish(tenant: TenantRef, planId: string): Promise<PlanStatus | null> {
    const plan = await this.planRows.findById(tenant, planId);
    if (!plan) {
      return null;
    }
    const pending = this.isPending(plan);
    const status: PlanStatus = pending ? 'publish_failed' : 'published';
    const finished = await this.publishing.finishPublishing(planId, {
      status,
      publishedAt: pending ? plan.publishedAt : new Date(),
    });
    return finished ? status : null;
  }

  // The repository whose Documentation the plan publishes on.
  private publishesIn(plan: PlanRecord): ProjectRecord | null {
    return this.documentation.publishesIn({
      repositories: plan.projects,
      chosenId: plan.documentationProjectId,
    });
  }

  private isPending(plan: PlanRecord): boolean {
    const repository = this.publishesIn(plan);
    return (
      plan.tickets.some((ticket) => !ticket.ticketKey || ticket.changedAt) ||
      this.documentation.adrsPlaced(plan.adrs, repository).some((adr) => !adr.pageUrl) ||
      this.documentation
        .termsPlaced(plan.domainTerms, repository)
        .some((term) => !term.publishedAt) ||
      (plan.createEpic && !plan.epicKey)
    );
  }

  // A planned ticket gets the planned label and the label of its repository's Tickets filter, and is
  // created on the site of that Tickets connector.
  private publishTicketOf(
    plan: PlanRecord,
    found: PlanTicketRecord,
    labels: string[],
  ): PublishTicket {
    const tickets = found.project.connectors.tickets;
    return {
      id: found.id,
      position: found.position,
      published: Boolean(found.ticketKey),
      changed: Boolean(found.ticketKey && found.changedAt),
      ticketKey: found.ticketKey,
      ticketProjectKey: tickets?.projectKey ?? '',
      siteUrl: this.trackers.siteUrlOf(tickets),
      issueType: this.summaries.issueTypeOf(found.type),
      summary: this.summaries.ofTicket(found),
      description: found.description,
      labels: this.ticketFields.labelsOf([...labels, tickets?.label ?? '']),
      components: [],
      priority: found.priority,
      storyPoints: found.storyPoints,
      blockedBy: found.blockedBy.map((blockerId) => {
        const blocker = plan.tickets.find((candidate) => candidate.id === blockerId);
        return {
          id: blockerId,
          position: blocker?.position ?? 0,
          ticketKey: blocker?.ticketKey ?? null,
        };
      }),
    };
  }

  private draftIdOf(item: PublishItem, id: string | undefined): string {
    return id ?? this.needs(`A ${item} needs the id of its draft`);
  }

  private needs(message: string): never {
    throw new PublishItemNeeds(message);
  }
}
