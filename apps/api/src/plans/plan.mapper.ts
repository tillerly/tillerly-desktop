import { Injectable } from '@nestjs/common';
import type { NewDomainEvent } from '../domain-events/domain-events.interface';
import { storedPrioritySchema } from './plans.validators';
import type { Prisma } from '../generated/prisma/client';
import { projectSelect, ProjectMapper } from '../projects/project.mapper';
import { OptionalUtils } from '../common/utils/optional.utils';
import { OwnerUtils } from '../tenancy/utils/owner.utils';
import type { PlanTicketsRef, RunPrompt } from '../runs/runs.interface';
import type {
  NewPlanQuestions,
  PlanAdrRecord,
  PlanDetailFacts,
  PlanDomainTermRecord,
  PlanEventFacts,
  PlanOfTenant,
  PlanRecord,
  PlanSummaryFacts,
  PlanSummaryRecord,
  PlanTicketFacts,
  PlanTicketRecord,
  PlannedTicketRef,
  PlannerPlan,
  PlannerPlanFacts,
  PlanBriefMessage,
} from './plans.interface';
import type {
  OpenQuestionCountRow,
  PlanAdrRow,
  PlanDomainTermRow,
  PlannedTicketRow,
  PlanOfTenantRow,
  PlanTenantRow,
  PlanMessageRow,
  PlanQuestionRow,
  PlanRow,
  PlanSummaryRow,
  PlanTicketRow,
  PlanBuilderTicketRow,
} from './prisma/prisma-plan.types';
import { BUILDER_ACTIVE, BUILDER_PLAN_STEP } from './plans.constants';
import type {
  PlanEventName,
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanMessageView,
  PlanQuestionView,
  PlanRepositoryView,
  PlanSummaryView,
  PlanTicketView,
  PlanBuilderTicket,
} from './plans.types';
import { DocumentationUtils } from './publishing/utils/documentation.utils';
import { PlanRulesUtils } from './utils/plan-rules.utils';
import type { OwnedRow, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { ProjectRecord } from '../projects/projects.interface';

// Planning's selects and PlanMapper: rows to records (`PlanRecord`, `PlanSummaryRecord`) and to the
// views the dashboard imports — summary, detail, ticket, ADR, term, message and question — and to the
// plan its planner reads (`toPlannerPlan`). A view is written whole, its owner and whether its viewer
// may reassign it included, from the facts the service gathered for the list.
//
// The summary (`toSummary`) is of a `PlanSummaryRecord`, which a `PlanRecord` is too: the list,
// read by `planSummarySelect` with no draft's text, and a plan's page count its drafts by one rule.
// The ADR tags and the question options are read in their order here (`planAdrSelect`,
// `planQuestionSelect`), and the questions' rows written with their options (`toQuestionRows`).
export const planTicketSelect = {
  id: true,
  projectId: true,
  position: true,
  origin: true,
  type: true,
  title: true,
  impactedService: true,
  storyPoints: true,
  priority: true,
  description: true,
  ticketKey: true,
  branch: true,
  publishError: true,
  publishedAt: true,
  changedAt: true,
  implementationWithdrawnAt: true,
  project: { select: projectSelect },
  blockedBy: { select: { blockerId: true } },
  // A read of the Builder's table, for the rule of a plan's deletion (Against the standards).
  builderTicket: { select: { status: true } },
} satisfies Prisma.PlanTicketSelect;

export const planAdrSelect = {
  id: true,
  title: true,
  tags: { select: { tag: true }, orderBy: { position: 'asc' } },
  body: true,
  pageId: true,
  pageUrl: true,
  publishError: true,
  publishedAt: true,
} satisfies Prisma.PlanAdrSelect;

export const planDomainTermSelect = {
  id: true,
  term: true,
  definition: true,
  publishError: true,
  publishedAt: true,
} satisfies Prisma.PlanDomainTermSelect;

// The Builder ticket a plan is of, and its plan Step: skipped, it was started without a plan. A read of
// the Builder's table (Against the standards).
export const planBuilderTicketSelect = {
  id: true,
  key: true,
  steps: { where: { step: BUILDER_PLAN_STEP }, select: { state: true } },
} satisfies Prisma.BuilderTicketSelect;

// A plan and every draft of it: its tickets in the order of work, the rest as they were written.
export const planSelect = {
  id: true,
  tenantId: true,
  ownerId: true,
  title: true,
  summary: true,
  status: true,
  epicKey: true,
  createEpic: true,
  harnessSessionId: true,
  implementationRequestedAt: true,
  publishedAt: true,
  documentationProjectId: true,
  createdAt: true,
  updatedAt: true,
  projects: { select: { project: { select: projectSelect } } },
  tickets: { select: planTicketSelect, orderBy: { position: 'asc' } },
  adrs: { select: planAdrSelect, orderBy: { createdAt: 'asc' } },
  domainTerms: { select: planDomainTermSelect, orderBy: { createdAt: 'asc' } },
  builderTicket: { select: planBuilderTicketSelect },
} satisfies Prisma.PlanSelect;

// What the list of plans reads of each (D122): the columns its summary shows, its
// repositories, its Builder ticket, and of its drafts only the columns the summary counts.
export const planSummarySelect = {
  id: true,
  tenantId: true,
  ownerId: true,
  title: true,
  status: true,
  epicKey: true,
  createEpic: true,
  implementationRequestedAt: true,
  documentationProjectId: true,
  createdAt: true,
  updatedAt: true,
  projects: { select: { project: { select: projectSelect } } },
  tickets: { select: { id: true, ticketKey: true, changedAt: true } },
  adrs: { select: { pageUrl: true } },
  domainTerms: { select: { publishedAt: true } },
  builderTicket: { select: planBuilderTicketSelect },
} satisfies Prisma.PlanSelect;

// What a plan's event says of it.
export const planEventSelect = {
  id: true,
  tenantId: true,
} satisfies Prisma.PlanSelect;

export const planMessageSelect = {
  id: true,
  role: true,
  content: true,
  runId: true,
  createdAt: true,
} satisfies Prisma.PlanMessageSelect;

export const planQuestionSelect = {
  id: true,
  runId: true,
  question: true,
  recommendation: true,
  why: true,
  options: { select: { text: true }, orderBy: { position: 'asc' } },
  status: true,
  answer: true,
  createdAt: true,
  answeredAt: true,
} satisfies Prisma.PlanQuestionSelect;

export const plannedTicketSelect = {
  id: true,
  ticketKey: true,
  title: true,
  projectId: true,
  implementationWithdrawnAt: true,
  position: true,
  origin: true,
  planId: true,
  plan: { select: { title: true, ownerId: true } },
  project: { select: { name: true } },
} satisfies Prisma.PlanTicketSelect;

export const planOfTenantSelect = {
  id: true,
  tenantId: true,
} satisfies Prisma.PlanSelect;

@Injectable()
export class PlanMapper {
  constructor(
    private readonly projects: ProjectMapper,
    private readonly documentation: DocumentationUtils,
    private readonly owners: OwnerUtils,
    private readonly optional: OptionalUtils,
    private readonly rules: PlanRulesUtils,
  ) {}

  // A plan's events have no Jira key of their own: their subject is the plan.
  toPlanEvent(name: PlanEventName, { id, tenantId }: PlanEventFacts): NewDomainEvent {
    return { subjectKey: null, tenantId, event: { name, payload: { planId: id } } };
  }

  // A new plan's row, of its owner (D34).
  ownerColumnsOf(owner: OwnerRef): OwnedRow {
    return this.owners.columnsOf(owner);
  }

  // The plan's Builder ticket, none for a plan of Plans: started without a plan when its plan Step
  // was skipped.
  toBuilderTicket(row: PlanBuilderTicketRow | null): PlanBuilderTicket | null {
    if (row === null) return null;
    return {
      id: row.id,
      key: row.key,
      startedWithoutPlan: this.rules.startedWithoutPlan(row.steps),
    };
  }

  // The brief an imported plan opens with, as its conversation's first message: none for a plan that
  // only holds its ticket.
  briefMessagesOf(brief: string | null): PlanBriefMessage[] {
    return this.optional.listOf(brief).map((content) => ({ role: 'user', content }));
  }

  toRecord(row: PlanRow): PlanRecord {
    return {
      id: row.id,
      owner: this.owners.ownerOf(row),
      title: row.title,
      summary: row.summary,
      status: row.status,
      epicKey: row.epicKey,
      createEpic: row.createEpic,
      harnessSessionId: row.harnessSessionId,
      implementationRequestedAt: row.implementationRequestedAt,
      publishedAt: row.publishedAt,
      documentationProjectId: row.documentationProjectId,
      builderTicket: this.toBuilderTicket(row.builderTicket),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      projects: row.projects.map((link) => this.projects.toRecord(link.project)),
      tickets: row.tickets.map((ticket) => this.toTicket(ticket)),
      adrs: row.adrs.map((adr) => this.toAdr(adr)),
      domainTerms: row.domainTerms.map((term) => this.toDomainTerm(term)),
    };
  }

  toSummaryRecord(row: PlanSummaryRow): PlanSummaryRecord {
    return {
      id: row.id,
      owner: this.owners.ownerOf(row),
      title: row.title,
      status: row.status,
      epicKey: row.epicKey,
      createEpic: row.createEpic,
      implementationRequestedAt: row.implementationRequestedAt,
      documentationProjectId: row.documentationProjectId,
      builderTicket: this.toBuilderTicket(row.builderTicket),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      projects: row.projects.map((link) => this.projects.toRecord(link.project)),
      tickets: row.tickets.map((ticket) => ({
        id: ticket.id,
        ticketKey: ticket.ticketKey,
        changedAt: ticket.changedAt,
      })),
      adrs: row.adrs.map((adr) => ({ pageUrl: adr.pageUrl })),
      domainTerms: row.domainTerms.map((term) => ({ publishedAt: term.publishedAt })),
    };
  }

  toTicket(row: PlanTicketRow): PlanTicketRecord {
    return {
      id: row.id,
      projectId: row.projectId,
      project: this.projects.toRecord(row.project),
      position: row.position,
      origin: row.origin,
      type: row.type,
      title: row.title,
      impactedService: row.impactedService,
      storyPoints: row.storyPoints,
      priority: storedPrioritySchema.parse(row.priority),
      description: row.description,
      ticketKey: row.ticketKey,
      branch: row.branch,
      publishError: row.publishError,
      publishedAt: row.publishedAt,
      changedAt: row.changedAt,
      implementationWithdrawnAt: row.implementationWithdrawnAt,
      inBuilder: row.builderTicket?.status === BUILDER_ACTIVE,
      blockedBy: row.blockedBy.map((dependency) => dependency.blockerId),
    };
  }

  toAdr(row: PlanAdrRow): PlanAdrRecord {
    return {
      id: row.id,
      title: row.title,
      tags: row.tags.map(({ tag }) => tag),
      body: row.body,
      pageId: row.pageId,
      pageUrl: row.pageUrl,
      publishError: row.publishError,
      publishedAt: row.publishedAt,
    };
  }

  toDomainTerm(row: PlanDomainTermRow): PlanDomainTermRecord {
    return {
      id: row.id,
      term: row.term,
      definition: row.definition,
      publishError: row.publishError,
      publishedAt: row.publishedAt,
    };
  }

  toMessage(row: PlanMessageRow): PlanMessageView {
    return {
      id: row.id,
      role: row.role,
      content: row.content,
      runId: row.runId,
      createdAt: row.createdAt.toISOString(),
    };
  }

  toQuestion(row: PlanQuestionRow): PlanQuestionView {
    return {
      id: row.id,
      runId: row.runId,
      question: row.question,
      recommendation: row.recommendation,
      why: row.why,
      options: row.options.map(({ text }) => text),
      status: row.status,
      answer: row.answer,
      askedAt: row.createdAt.toISOString(),
      answeredAt: row.answeredAt?.toISOString() ?? null,
    };
  }

  // The rows of the questions a turn asks, a millisecond apart so that they read back in the order
  // they were asked, each with its options in their order.
  toQuestionRows(
    { planId, runId, questions }: NewPlanQuestions,
    at: Date,
  ): Prisma.PlanQuestionUncheckedCreateInput[] {
    return questions.map((question, index) => ({
      planId,
      runId,
      question: question.question,
      recommendation: question.recommendation,
      why: question.why,
      options: { create: question.options.map((text, position) => ({ position, text })) },
      createdAt: new Date(at.getTime() + index),
    }));
  }

  // The row of the prompt a plan's planner conversation started with: written whole, created or
  // replaced.
  toConversationPromptData(
    planId: string,
    prompt: RunPrompt,
  ): Prisma.PlanConversationPromptUncheckedCreateInput {
    return {
      planId,
      promptVersionId: prompt.versionId,
      coreRevision: prompt.coreRevision,
      defaultInstructionsRevision: prompt.defaultInstructionsRevision,
    };
  }

  toPlanOfTenant(row: PlanOfTenantRow): PlanOfTenant {
    return { tenantId: row.tenantId, planId: row.id };
  }

  // Only the tickets on Jira have a key: the row is read with one.
  toPlannedTicket(row: PlannedTicketRow): PlannedTicketRef {
    return {
      id: row.id,
      ticketKey: row.ticketKey ?? '',
      title: row.title,
      projectId: row.projectId,
      position: row.position,
      origin: row.origin,
      planId: row.planId,
      planTitle: row.plan.title,
      planOwnerId: row.plan.ownerId,
      projectName: row.project.name,
      withdrawn: row.implementationWithdrawnAt !== null,
    };
  }

  // The plan and its tickets, whose sessions' facts its summary shows.
  toPlanTickets(plan: PlanSummaryRecord): PlanTicketsRef {
    return { planId: plan.id, planTicketIds: plan.tickets.map((ticket) => ticket.id) };
  }

  // A plan of the list, with its owner and whether the viewer may reassign it.
  toSummary(
    plan: PlanSummaryRecord,
    { runs, openQuestions, mergedTickets, owner, reassignable }: PlanSummaryFacts,
  ): PlanSummaryView {
    const count = <T>(items: T[], isPublished: (item: T) => boolean) => ({
      total: items.length,
      published: items.filter(isPublished).length,
    });
    const publishesIn = this.documentation.publishesIn({
      repositories: plan.projects,
      chosenId: plan.documentationProjectId,
    });
    return {
      id: plan.id,
      title: plan.title,
      status: plan.status,
      epicKey: plan.epicKey,
      createEpic: plan.createEpic,
      repositories: plan.projects.map((project) => this.toRepositoryView(project)),
      tickets: {
        total: plan.tickets.length,
        published: plan.tickets.filter((ticket) => Boolean(ticket.ticketKey)).length,
        changed: plan.tickets.filter((ticket) => ticket.changedAt).length,
        merged: mergedTickets,
      },
      openQuestions,
      adrs: count(plan.adrs, (adr) => Boolean(adr.pageUrl)),
      domainTerms: count(plan.domainTerms, (term) => Boolean(term.publishedAt)),
      documentationProjectId: plan.documentationProjectId,
      builderTicket: plan.builderTicket,
      publishesIn: publishesIn && { projectId: publishesIn.id, projectName: publishesIn.name },
      documentationLeftOut: this.documentation.leftOut(plan, publishesIn),
      activeRun: runs.activeRun,
      implementationRequestedAt: plan.implementationRequestedAt?.toISOString() ?? null,
      planningCostUsd: runs.planningCostUsd,
      implementationCostUsd: runs.implementationCostUsd,
      createdAt: plan.createdAt.toISOString(),
      updatedAt: plan.updatedAt.toISOString(),
      owner,
      reassignable,
    };
  }

  toRepositoryView(project: ProjectRecord): PlanRepositoryView {
    return {
      id: project.id,
      name: project.name,
      path: project.path,
      codeHostRepo: project.codeHostRepo,
      enabled: project.enabled,
      present: project.present,
    };
  }

  // Each plan's open questions, in the order of the ids: a plan the GROUP BY did not find has none.
  toOpenQuestionCounts(
    planIds: readonly string[],
    rows: readonly OpenQuestionCountRow[],
  ): number[] {
    return planIds.map((planId) => rows.find((row) => row.planId === planId)?._count._all ?? 0);
  }

  // A plan as the dashboard shows it, composed of what the service gathered: its summary's fields,
  // then its drafts and its conversation.
  toDetailView(
    plan: PlanRecord,
    { summary, messages, questions, ticketDrafts }: PlanDetailFacts,
  ): PlanDetailView {
    return {
      id: summary.id,
      title: summary.title,
      status: summary.status,
      epicKey: summary.epicKey,
      createEpic: summary.createEpic,
      repositories: summary.repositories,
      tickets: summary.tickets,
      openQuestions: summary.openQuestions,
      adrs: summary.adrs,
      domainTerms: summary.domainTerms,
      documentationProjectId: summary.documentationProjectId,
      builderTicket: summary.builderTicket,
      publishesIn: summary.publishesIn,
      documentationLeftOut: summary.documentationLeftOut,
      activeRun: summary.activeRun,
      implementationRequestedAt: summary.implementationRequestedAt,
      planningCostUsd: summary.planningCostUsd,
      implementationCostUsd: summary.implementationCostUsd,
      createdAt: summary.createdAt,
      updatedAt: summary.updatedAt,
      summary: plan.summary,
      publishedAt: plan.publishedAt?.toISOString() ?? null,
      messages,
      questions,
      ticketDrafts,
      adrDrafts: plan.adrs.map((adr) => this.toAdrView(adr)),
      domainTermDrafts: plan.domainTerms.map((term) => this.toDomainTermView(term)),
      owner: summary.owner,
      reassignable: summary.reassignable,
    };
  }

  // The plan as its planner reads it: its drafts, its questions and its repositories.
  toPlannerPlan(plan: PlanRecord, { questions, ticketDrafts }: PlannerPlanFacts): PlannerPlan {
    return {
      title: plan.title,
      summary: plan.summary,
      status: plan.status,
      epicKey: plan.epicKey,
      createEpic: plan.createEpic,
      repositories: plan.projects.map((project) => this.toRepositoryView(project)),
      ticketDrafts,
      adrDrafts: plan.adrs.map((adr) => this.toAdrView(adr)),
      questions,
      domainTermDrafts: plan.domainTerms.map((term) => this.toDomainTermView(term)),
    };
  }

  // A ticket of a plan, with its summary on its tracker and where its implementation is.
  toTicketView(
    ticket: PlanTicketRecord,
    { trackerSummary, implementation }: PlanTicketFacts,
  ): PlanTicketView {
    return {
      id: ticket.id,
      position: ticket.position,
      origin: ticket.origin,
      projectId: ticket.projectId,
      projectName: ticket.project.name,
      codeHostRepo: ticket.project.codeHostRepo,
      type: ticket.type,
      title: ticket.title,
      impactedService: ticket.impactedService,
      storyPoints: ticket.storyPoints,
      priority: ticket.priority,
      description: ticket.description,
      blockedBy: ticket.blockedBy,
      trackerSummary,
      ticketKey: ticket.ticketKey,
      publishError: ticket.publishError,
      publishedAt: ticket.publishedAt?.toISOString() ?? null,
      changedAt: ticket.changedAt?.toISOString() ?? null,
      implementation,
    };
  }

  toAdrView(adr: PlanAdrRecord): PlanAdrView {
    return {
      id: adr.id,
      title: adr.title,
      tags: adr.tags,
      body: adr.body,
      pageUrl: adr.pageUrl,
      publishError: adr.publishError,
      publishedAt: adr.publishedAt?.toISOString() ?? null,
    };
  }

  toDomainTermView(term: PlanDomainTermRecord): PlanDomainTermView {
    return {
      id: term.id,
      term: term.term,
      definition: term.definition,
      publishError: term.publishError,
      publishedAt: term.publishedAt?.toISOString() ?? null,
    };
  }
  toTenant({ tenantId }: PlanTenantRow): TenantRef {
    return { tenantId };
  }
}
