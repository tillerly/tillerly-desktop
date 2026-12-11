import type { z } from 'zod';
import type { DomainEventName, DomainEventOf } from '../domain-events/domain-events.types';
import type {
  createPlanBodySchema,
  listPlansQuerySchema,
  messageBodySchema,
  planEpicsQuerySchema,
  planMessageRoleSchema,
  planQuestionInputSchema,
  planQuestionStatusSchema,
  questionAnswerSchema,
  planStatusSchema,
  planTicketOriginSchema,
  planTicketTypeSchema,
  prioritySchema,
  updatePlanBodySchema,
  planSummaryViewSchema,
  planEpicsViewSchema,
  planDetailViewSchema,
  planTicketViewSchema,
  planAdrViewSchema,
  planDomainTermViewSchema,
  planRepositoryViewSchema,
  documentationLeftOutSchema,
  planMessageViewSchema,
  planQuestionViewSchema,
  implementationSnapshotSchema,
  implementationStateSchema,
  planBuilderTicketSchema,
} from './plans.validators';

export type PlanStatus = z.infer<typeof planStatusSchema>;

// The events of a plan, in the outbox.
export type PlanEventName = Extract<
  DomainEventName,
  'ImplementationRequested' | 'PlanPublished' | 'PlanPublishFailed'
>;

export type PlanMessageRole = z.infer<typeof planMessageRoleSchema>;

export type PlanQuestionStatus = z.infer<typeof planQuestionStatusSchema>;

export type PlanQuestionInput = z.infer<typeof planQuestionInputSchema>;

export type QuestionAnswer = z.infer<typeof questionAnswerSchema>;

export type PlanTicketType = z.infer<typeof planTicketTypeSchema>;

export type PlanTicketOrigin = z.infer<typeof planTicketOriginSchema>;

export type Priority = z.infer<typeof prioritySchema>;

export type CreatePlanBody = z.infer<typeof createPlanBodySchema>;

export type UpdatePlanBody = z.infer<typeof updatePlanBodySchema>;

// Who changed a plan's repositories, as its notice names them: the owner's name, or
// REPOSITORIES_NOTICE.planner. The caller says it: the dashboard's PATCH, or the planner's tool.
export type NoticeAuthor = string;

export type MessageBody = z.infer<typeof messageBodySchema>;

export type PlanEpicsQuery = z.infer<typeof planEpicsQuerySchema>;

export type ListPlansQuery = z.infer<typeof listPlansQuerySchema>;

// What the outbox's RunFinished says of a session that ended, whatever ended it.
export type RunEndFacts = DomainEventOf<'RunFinished'>['payload'];

export type PlanSummaryView = z.infer<typeof planSummaryViewSchema>;

export type PlanEpicsView = z.infer<typeof planEpicsViewSchema>;

export type PlanDetailView = z.infer<typeof planDetailViewSchema>;

export type PlanTicketView = z.infer<typeof planTicketViewSchema>;

export type PlanAdrView = z.infer<typeof planAdrViewSchema>;

export type PlanDomainTermView = z.infer<typeof planDomainTermViewSchema>;

export type PlanRepositoryView = z.infer<typeof planRepositoryViewSchema>;

export type DocumentationLeftOut = z.infer<typeof documentationLeftOutSchema>;

export type PlanMessageView = z.infer<typeof planMessageViewSchema>;

export type PlanQuestionView = z.infer<typeof planQuestionViewSchema>;

export type ImplementationSnapshot = z.infer<typeof implementationSnapshotSchema>;

export type ImplementationState = z.infer<typeof implementationStateSchema>;

export type PlanBuilderTicket = z.infer<typeof planBuilderTicketSchema>;
