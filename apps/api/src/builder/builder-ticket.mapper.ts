import { Injectable } from '@nestjs/common';
import type { NewDomainEvent, StoredDomainEvent } from '../domain-events/domain-events.interface';
import { JsonUtils } from '../common/utils/json.utils';
import type { Prisma } from '../generated/prisma/client';
import type { TicketSessions } from '../work/work.interface';
import { TicketSessionsUtils } from '../work/tickets/utils/ticket-sessions.utils';
import { OwnerUtils } from '../tenancy/utils/owner.utils';
import {
  BUILDER_FLOW,
  BUILDER_ORIGIN,
  FINISHED_STATES,
  START_STATES,
  UNSTARTED_STATES,
} from './builder.constants';
import type {
  BuilderReassignment,
  BuilderTicketRef,
  BuilderReaction,
  BuilderStepRecord,
  BuilderTicketFacts,
  BuilderTicketRecord,
  MergedBuilderTicket,
  NewBuilderTicket,
  ShownStep,
  StepChange,
} from './builder.interface';
import type {
  BuilderStepDetail,
  BuilderStepView,
  MergedTicketRecord,
  TimelineEvent,
  BuilderTicketDetailView,
  BuilderTicketView,
  BuilderTimelineEntry,
} from './builder.types';
import { builderStepDetailSchema } from './builder.validators';
import type {
  BuilderTicketMoveRow,
  BuilderTicketRefRow,
  BuilderTicketRow,
} from './prisma/prisma-builder-ticket.types';
import { BuilderTimelineUtils } from './utils/builder-timeline.utils';

// The rows of the Builder tickets: a ticket, its Steps in the flow's order and its timeline as the
// Builder's views read them, its Delivery ticket and what Resume starts, what a reaction and a
// moved Step write, and the selects its repository reads them by.
//
// A Builder ticket by its key: whether a ticket of the list is in the Builder.
export const builderTicketRefSelect = { id: true, key: true } satisfies Prisma.BuilderTicketSelect;

// A Builder ticket moving to another member (Reassign): where it is, and what its event names.
export const builderTicketMoveSelect = {
  id: true,
  tenantId: true,
  key: true,
  projectId: true,
} satisfies Prisma.BuilderTicketSelect;

export const builderTicketSelect = {
  id: true,
  tenantId: true,
  ownerId: true,
  key: true,
  summary: true,
  projectId: true,
  planId: true,
  planTicketId: true,
  planTicket: { select: { id: true, position: true, plan: { select: { id: true, title: true } } } },
  status: true,
  qaDoneCommit: true,
  qaDoneAt: true,
  closedAt: true,
  createdAt: true,
  updatedAt: true,
  project: { select: { name: true } },
  steps: {
    select: {
      step: true,
      state: true,
      attempt: true,
      detail: true,
      startedAt: true,
      finishedAt: true,
    },
  },
} satisfies Prisma.BuilderTicketSelect;

@Injectable()
export class BuilderTicketMapper {
  constructor(
    private readonly json: JsonUtils,
    private readonly timeline: BuilderTimelineUtils,
    private readonly sessions: TicketSessionsUtils,
    private readonly owners: OwnerUtils,
  ) {}

  toRef({ id, key }: BuilderTicketRefRow): BuilderTicketRef {
    return { id, key };
  }

  // Its timeline's line of a Reassign: the plan it moved with, and the two members by their names.
  toOwnerChanged(
    { tenantId, key }: BuilderTicketMoveRow,
    { planId, from, to, fromName, toName }: BuilderReassignment,
  ): NewDomainEvent {
    return {
      tenantId,
      subjectKey: key,
      event: {
        name: 'OwnerChanged',
        payload: {
          planId,
          from: { id: from.memberId, name: fromName },
          to: { id: to.memberId, name: toName },
        },
      },
    };
  }

  toRecord(row: BuilderTicketRow): BuilderTicketRecord {
    return {
      id: row.id,
      tenantId: row.tenantId,
      owner: this.owners.ownerOf(row),
      key: row.key,
      summary: row.summary,
      projectId: row.projectId,
      projectName: row.project.name,
      origin: BUILDER_ORIGIN[`${row.planTicketId !== null}`],
      planId: row.planId,
      planTicket: row.planTicket && {
        id: row.planTicket.id,
        planId: row.planTicket.plan.id,
        planTitle: row.planTicket.plan.title,
        position: row.planTicket.position,
      },
      status: row.status,
      qaDoneCommit: row.qaDoneCommit,
      qaDoneAt: row.qaDoneAt,
      closedAt: row.closedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      steps: row.steps.map((step) => ({
        step: step.step,
        state: step.state,
        attempt: step.attempt,
        detail: this.json.parseValue({
          value: step.detail,
          schema: builderStepDetailSchema,
          fallback: {},
        }),
        startedAt: step.startedAt,
        finishedAt: step.finishedAt,
      })),
    };
  }

  // The steps in the order of the flow, each in the state it shows — queued with its session's blocked
  // reason while that session waits to start (D219) —, with when they started and finished; its owner,
  // and whether the viewer may reassign it.
  toView(
    ticket: BuilderTicketRecord,
    { currentStep, deliveryTicket, owner, reassignable, steps }: BuilderTicketFacts,
  ): BuilderTicketView {
    return {
      id: ticket.id,
      key: ticket.key,
      summary: ticket.summary,
      projectId: ticket.projectId,
      projectName: ticket.projectName,
      origin: ticket.origin,
      planId: ticket.planTicket?.planId ?? ticket.planId,
      planTicket: ticket.planTicket && {
        planId: ticket.planTicket.planId,
        position: ticket.planTicket.position,
        planTitle: ticket.planTicket.planTitle,
      },
      status: ticket.status,
      currentStep,
      steps: BUILDER_FLOW.flatMap((name) =>
        steps.filter((shown) => shown.record.step === name).map((shown) => this.toStepView(shown)),
      ),
      qaDoneCommit: ticket.qaDoneCommit,
      deliveryTicket,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      owner,
      reassignable,
    };
  }

  private toStepView({ record, state, blockedReason }: ShownStep): BuilderStepView {
    return {
      step: record.step,
      state,
      blockedReason,
      attempt: record.attempt,
      detail: record.detail,
      startedAt: record.startedAt?.toISOString() ?? null,
      finishedAt: record.finishedAt?.toISOString() ?? null,
    };
  }

  // The Delivery ticket of a Builder ticket, and what Resume starts on it (null: nothing now).
  toDeliveryRef(delivery: TicketSessions | undefined): BuilderTicketView['deliveryTicket'] {
    return (
      (delivery && {
        id: delivery.id,
        resumeAs: this.sessions.resumeAsOf({
          status: delivery.status,
          sessions: delivery.sessions.map((session) => session.status),
          headBuild: delivery.headBuild,
        }),
      }) ??
      null
    );
  }

  toDetail(view: BuilderTicketView, events: StoredDomainEvent[]): BuilderTicketDetailView {
    return {
      id: view.id,
      key: view.key,
      summary: view.summary,
      projectId: view.projectId,
      projectName: view.projectName,
      origin: view.origin,
      planId: view.planId,
      planTicket: view.planTicket,
      status: view.status,
      currentStep: view.currentStep,
      steps: view.steps,
      qaDoneCommit: view.qaDoneCommit,
      deliveryTicket: view.deliveryTicket,
      createdAt: view.createdAt,
      updatedAt: view.updatedAt,
      timeline: events
        .filter((stored) => this.timeline.shown(stored))
        .map((stored) => this.toTimelineEntry(stored)),
      owner: view.owner,
      reassignable: view.reassignable,
    };
  }

  toTimelineEntry({ event, createdAt }: StoredDomainEvent<TimelineEvent>): BuilderTimelineEntry {
    return { name: event.name, at: createdAt.toISOString(), state: this.timeline.stateOf(event) };
  }

  toCreateData(ticket: NewBuilderTicket): Prisma.BuilderTicketUncheckedCreateInput {
    const columns = this.owners.columnsOf(ticket.owner);
    return {
      tenantId: columns.tenantId,
      ownerId: columns.ownerId,
      key: ticket.key,
      summary: ticket.summary,
      projectId: ticket.projectId,
      planTicketId: ticket.planTicketId,
      steps: {
        create: BUILDER_FLOW.map((step) => ({ step, state: START_STATES[ticket.origin][step] })),
      },
    };
  }

  // What a reaction changes of the ticket itself: closed with its status, QA done on a commit.
  toTicketData(
    { status, qaDoneCommit }: BuilderReaction,
    at: Date,
  ): Prisma.BuilderTicketUpdateInput {
    return {
      status,
      closedAt: status && at,
      qaDoneCommit,
      qaDoneAt: qaDoneCommit && at,
    };
  }

  // A Step moved: its detail merged into what it had, a new attempt counted and started now, when
  // it started cleared while it is pending again, and when it finished kept while it is finished.
  toStepData(
    current: BuilderStepRecord,
    { state, detail, newAttempt }: StepChange,
    at: Date,
  ): Prisma.BuilderTicketStepUpdateInput {
    return {
      state,
      detail: this.detailAfter(current.detail, detail),
      attempt: newAttempt ? current.attempt + 1 : current.attempt,
      startedAt: UNSTARTED_STATES.has(state) ? null : this.startOf(current, newAttempt, at),
      finishedAt: FINISHED_STATES.has(state) ? (current.finishedAt ?? at) : null,
    };
  }

  // A Step's detail with the change's fields written over it: a field the change names replaces the
  // one it had, an undefined one included, which clears it.
  private detailAfter(
    current: BuilderStepDetail,
    change: BuilderStepDetail | undefined,
  ): BuilderStepDetail {
    const named = change ?? {};
    return {
      runId: this.fieldAfter('runId', current, named),
      error: this.fieldAfter('error', current, named),
      pullRequestId: this.fieldAfter('pullRequestId', current, named),
      commit: this.fieldAfter('commit', current, named),
    };
  }

  // One field of a Step's detail after a change: the change's when it names the field, else the one
  // it had.
  private fieldAfter<K extends keyof BuilderStepDetail>(
    key: K,
    current: BuilderStepDetail,
    change: BuilderStepDetail,
  ): BuilderStepDetail[K] {
    return key in change ? change[key] : current[key];
  }

  // When a started Step started: now for a new attempt, else when it first did.
  private startOf(current: BuilderStepRecord, newAttempt: boolean | undefined, at: Date): Date {
    return newAttempt ? at : (current.startedAt ?? at);
  }

  toMerged(row: MergedTicketRecord): MergedBuilderTicket {
    return {
      key: row.key,
      ownerId: row.owner_id,
      startedAt: row.started_at,
      mergedAt: row.merged_at,
      planId: row.plan_id,
      planTicketId: row.plan_ticket_id,
      period: row.period,
      bucket: row.bucket,
    };
  }
}
