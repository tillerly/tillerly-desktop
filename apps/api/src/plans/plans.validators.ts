import { z } from 'zod';
import { pageQuerySchema, pageSchemaOf } from '../common/common.validators';
import { ticketKeySchema } from '@tillerly/runner/protocol/connectors/connectors.validators';
import {
  DEFAULT_PRIORITY,
  MAX_QUESTION_OPTIONS,
  MAX_QUESTIONS_PER_TURN,
  PLAN_TEXT_MAX_CHARS,
  PLAN_TITLE_MAX_CHARS,
  PRIORITIES,
  TICKET_TYPES,
  TITLE_MIN_CHARS,
} from './plans.constants';
import { ownerViewSchema } from '../tenancy/tenancy.validators';
import { planActiveRunSchema } from '../runs/runs.validators';
import {
  trackerEpicSchema,
  trackerSiteFailureSchema,
} from '../connectors/trackers/trackers.validators';
import { ticketStatusSchema } from '../work/work.validators';

export const planStatusSchema = z.enum(['draft', 'publishing', 'published', 'publish_failed']);

export const planMessageRoleSchema = z.enum(['user', 'agent', 'system']);

export const planQuestionStatusSchema = z.enum(['open', 'answered', 'withdrawn']);

export const planTicketTypeSchema = z.enum(TICKET_TYPES);

// Drafted in the plan, or a Jira ticket imported as it is (the Builder's T1).
export const planTicketOriginSchema = z.enum(['planned', 'imported']);

export const prioritySchema = z.enum(PRIORITIES);

// A priority read back from the database: the column is free text, written only through
// prioritySchema; a value written before that reads as the default rather than breaking the plan.
export const storedPrioritySchema = prioritySchema.catch(DEFAULT_PRIORITY);

// Whether no two items of a list have one key: what a list that names each thing once refines with.
const eachOnce =
  <T>(keyOf: (item: T) => string) =>
  (items: readonly T[]): boolean =>
    new Set(items.map(keyOf)).size === items.length;

// The repositories of a plan, each named once: a second mention would collide on plans_projects.
const projectIdsSchema = z.array(z.string()).refine(
  eachOnce((id: string) => id),
  'name each repository once',
);

// A plan's title, and an ADR's (the drafts' validators read it).
export const planTitleSchema = z.string().trim().min(TITLE_MIN_CHARS).max(PLAN_TITLE_MAX_CHARS);

// A plan's summary, its brief, a message of its conversation.
export const planTextSchema = z.string().trim().max(PLAN_TEXT_MAX_CHARS);

// The repository whose Documentation the plan publishes its ADRs and terms on: one of the
// plan's repositories; null leaves it to the first of them with a Documentation.
const documentationProjectIdSchema = z.string().trim().min(1).nullable().optional();

// A plan's epic is optional: none, an existing one (epicKey), or a new one created when it is
// published (createEpic), never both.
export const createPlanBodySchema = z
  .object({
    title: planTitleSchema,
    projectIds: projectIdsSchema.min(1, 'pick at least one repository'),
    epicKey: ticketKeySchema.nullable().optional(),
    createEpic: z.boolean().default(false),
    brief: planTextSchema.min(1),
    documentationProjectId: documentationProjectIdSchema,
  })
  .refine((body) => !(body.epicKey && body.createEpic), {
    message: 'choose an existing epic or a new one, not both',
    path: ['createEpic'],
  });

// The plans, the last updated first, by pages (D122).
export const listPlansQuerySchema = pageQuerySchema;

// The open epics a plan's epic is chosen from: those of the repositories named (comma-separated),
// each read through its Tickets connector, narrowed by words of their title.
export const planEpicsQuerySchema = z.object({
  projectIds: z
    .string()
    .transform((ids) =>
      ids
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string()).min(1, 'name a repository')),
  search: z.string().trim().max(100).default(''),
});

// The repositories a change adds to the plan and takes out of it, never the list: a change made
// meanwhile — a repository the planner added (update_plan) — is kept.
export const updatePlanBodySchema = z
  .object({
    title: planTitleSchema.optional(),
    summary: planTextSchema.nullable().optional(),
    epicKey: ticketKeySchema.nullable().optional(),
    createEpic: z.boolean().optional(),
    addProjectIds: projectIdsSchema.optional(),
    removeProjectIds: projectIdsSchema.optional(),
    documentationProjectId: documentationProjectIdSchema,
  })
  .refine(
    ({ addProjectIds = [], removeProjectIds = [] }) =>
      !addProjectIds.some((id) => removeProjectIds.includes(id)),
    { message: 'add a repository or take it out, not both', path: ['removeProjectIds'] },
  );

// A question of the planner, as ask_questions takes it: the question, the answer it recommends and
// why, and the other answers it offers.
export const planQuestionInputSchema = z.object({
  question: z.string().trim().min(1).max(1_000),
  recommendation: z.string().trim().min(1).max(1_000),
  why: z.string().trim().min(1).max(2_000),
  options: z.array(z.string().trim().min(1).max(300)).max(MAX_QUESTION_OPTIONS).default([]),
});

// Questions asked together are independent: one turn asks 1 to MAX_QUESTIONS_PER_TURN.
export const planQuestionInputsSchema = z
  .array(planQuestionInputSchema)
  .min(1, `ask 1 to ${MAX_QUESTIONS_PER_TURN} questions`)
  .max(MAX_QUESTIONS_PER_TURN, `ask 1 to ${MAX_QUESTIONS_PER_TURN} questions`);

export const questionAnswerSchema = z.object({
  questionId: z.string().min(1),
  answer: z.string().trim().min(1).max(2_000),
});

// A message of the human: what they write, the answers to the planner's open questions, or both.
// Each question is answered once in a message.
export const messageBodySchema = z
  .object({
    content: planTextSchema.min(1).optional(),
    answers: z
      .array(questionAnswerSchema)
      .max(MAX_QUESTIONS_PER_TURN)
      .refine(
        eachOnce((answer: z.infer<typeof questionAnswerSchema>) => answer.questionId),
        'answer each question once',
      )
      .default([]),
  })
  .refine((body) => Boolean(body.content) || body.answers.length > 0, {
    message: 'write a message or answer a question',
    path: ['content'],
  });

export const planRepositoryViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  // Its clone in the member's folder; null for a project of the code host.
  path: z.string().nullable(),
  codeHostRepo: z.string().nullable(),
  enabled: z.boolean(),
  present: z.boolean(),
});

// The Builder ticket a plan is of. Started without a plan, the plan only holds it: there is no
// planner to write to, nor anything to publish or implement from it (its plan Step skipped).
export const planBuilderTicketSchema = z.object({
  id: z.string(),
  key: z.string(),
  startedWithoutPlan: z.boolean(),
});

// The repository a plan publishes its ADRs and domain terms on.
const publishesInViewSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
});

export const documentationLeftOutSchema = z.object({
  adrs: z.number(),
  domainTerms: z.number(),
});

export const planSummaryViewSchema = z.object({
  id: z.string(),
  // Who created it: only they change it; their colleagues read it.
  owner: ownerViewSchema,
  // Whoever reads it may reassign it: its owner, an admin of a team they are in, or an
  // organization admin.
  reassignable: z.boolean(),
  title: z.string(),
  status: planStatusSchema,
  epicKey: z.string().nullable(),
  createEpic: z.boolean(),
  repositories: z.array(planRepositoryViewSchema),
  // merged: those whose ticket of the resolvers is merged (Implementing, Done).
  tickets: z.object({
    total: z.number(),
    published: z.number(),
    changed: z.number(),
    merged: z.number(),
  }),
  // The planner's questions still open: what the plan waits for from its owner.
  openQuestions: z.number(),
  adrs: z.object({
    total: z.number(),
    published: z.number(),
  }),
  domainTerms: z.object({
    total: z.number(),
    published: z.number(),
  }),
  // The repository the human chose to publish the ADRs and terms on; null when none is chosen.
  documentationProjectId: z.string().nullable(),
  // The Builder ticket the plan is of, which is cancelled in the Builder, never deleted from Plans;
  // null for any other plan.
  builderTicket: planBuilderTicketSchema.nullable(),
  // The repository whose Documentation the plan publishes on (DocumentationUtils.publishesIn): the
  // chosen one, else the first of its repositories with a Documentation; null when none has one.
  publishesIn: publishesInViewSchema.nullable(),
  // The ADRs and domain terms not published yet that the Documentation it publishes on has no page
  // for (DocumentationUtils.leftOut): Publish leaves them out once the human agrees.
  documentationLeftOut: documentationLeftOutSchema,
  activeRun: planActiveRunSchema.nullable(),
  implementationRequestedAt: z.string().nullable(),
  planningCostUsd: z.number(),
  implementationCostUsd: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// The open epics a plan's epic is chosen from, in the order of the sites, the most recently updated
// first on each; a site that could not be read is named, and its epics are missing.
export const planEpicsViewSchema = z.object({
  epics: z.array(trackerEpicSchema),
  failures: z.array(trackerSiteFailureSchema),
});

export const planMessageViewSchema = z.object({
  id: z.string(),
  role: planMessageRoleSchema,
  content: z.string(),
  runId: z.string().nullable(),
  createdAt: z.string(),
});

// A question of the planner, with its recommended answer; once answered, a decision of the plan.
export const planQuestionViewSchema = z.object({
  id: z.string(),
  // The planner turn that asked it.
  runId: z.string().nullable(),
  question: z.string(),
  recommendation: z.string(),
  why: z.string(),
  options: z.array(z.string()),
  status: planQuestionStatusSchema,
  answer: z.string().nullable(),
  askedAt: z.string(),
  answeredAt: z.string().nullable(),
});

// Where a planned ticket is: a draft, published and waiting, being implemented by a resolver, or
// followed as a ticket of the resolvers (pushed, PR open, merged...).
export const implementationStateSchema = z.union([
  z.enum(['draft', 'not_requested', 'waiting', 'ready', 'queued', 'running', 'failed']),
  ticketStatusSchema,
]);

export const implementationSnapshotSchema = z.object({
  state: implementationStateSchema,
  // The blockers not merged yet.
  waitingFor: z.array(z.string()),
});

export const planTicketViewSchema = z.object({
  id: z.string(),
  position: z.number(),
  origin: planTicketOriginSchema,
  projectId: z.string(),
  projectName: z.string(),
  codeHostRepo: z.string().nullable(),
  type: planTicketTypeSchema,
  title: z.string(),
  impactedService: z.string(),
  storyPoints: z.number(),
  priority: prioritySchema,
  description: z.string(),
  blockedBy: z.array(z.string()),
  trackerSummary: z.string(),
  ticketKey: z.string().nullable(),
  publishError: z.string().nullable(),
  publishedAt: z.string().nullable(),
  // Edited since it was published: publishing again updates it on its tracker.
  changedAt: z.string().nullable(),
  implementation: implementationSnapshotSchema.extend({
    runId: z.string().nullable(),
    pullRequestId: z.number().nullable(),
    // The pull request's page on the code host; null without one.
    pullRequestUrl: z.string().nullable(),
  }),
});

export const planAdrViewSchema = z.object({
  id: z.string(),
  title: z.string(),
  tags: z.array(z.string()),
  body: z.string(),
  pageUrl: z.string().nullable(),
  publishError: z.string().nullable(),
  publishedAt: z.string().nullable(),
});

export const planDomainTermViewSchema = z.object({
  id: z.string(),
  term: z.string(),
  definition: z.string(),
  publishError: z.string().nullable(),
  publishedAt: z.string().nullable(),
});

export const planDetailViewSchema = planSummaryViewSchema.extend({
  summary: z.string().nullable(),
  publishedAt: z.string().nullable(),
  messages: z.array(planMessageViewSchema),
  // The questions open and answered, in the order they were asked; a withdrawn one is not shown.
  questions: z.array(planQuestionViewSchema),
  ticketDrafts: z.array(planTicketViewSchema),
  adrDrafts: z.array(planAdrViewSchema),
  domainTermDrafts: z.array(planDomainTermViewSchema),
});

// The page GET /api/plans answers, newest first, a page at a time.
export const planSummaryViewPageSchema = pageSchemaOf(planSummaryViewSchema);
