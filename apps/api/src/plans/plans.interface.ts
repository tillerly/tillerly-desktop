import type { TrackerEpicSearch } from '../connectors/trackers/trackers.interface';
import type { TrackerKind } from '../connectors/trackers/trackers.types';
import type { ProjectRecord, TicketsConnection } from '../projects/projects.interface';
import type { PlanRunFacts } from '../runs/runs.interface';
import type {
  PlanMessageRole,
  PlanQuestionInput,
  PlanStatus,
  PlanTicketOrigin,
  PlanTicketType,
  Priority,
  QuestionAnswer,
  UpdatePlanBody,
  PlanTicketView,
  PlanRepositoryView,
  PlanSummaryView,
  PlanAdrView,
  PlanDomainTermView,
  PlanMessageView,
  PlanQuestionView,
  PlanBuilderTicket,
} from './plans.types';
import type { OwnerChange, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { OwnerView } from '../tenancy/tenancy.types';

// What a ticket of a plan's view is composed of beside its row (PlanMapper.toTicketView): its summary
// on its tracker, and where its implementation is.
export interface PlanTicketFacts {
  trackerSummary: string;
  implementation: PlanTicketView['implementation'];
}

// What a plan's summary is composed of beside its row (PlanMapper.toSummary), read for a whole page
// at once (D122): its sessions' facts, its questions still open, its tickets the resolvers merged,
// its owner by name (MembersService.ownersOf) and whether the viewer may reassign it
// (MembersService.reassignableOwners).
export interface PlanSummaryFacts {
  runs: PlanRunFacts;
  openQuestions: number;
  mergedTickets: number;
  owner: OwnerView;
  reassignable: boolean;
}

// What a plan's detail is composed of beside its row (PlanMapper.toDetailView).
export interface PlanDetailFacts {
  summary: PlanSummaryView;
  messages: PlanMessageView[];
  questions: PlanQuestionView[];
  ticketDrafts: PlanTicketView[];
}

// What the planner's plan is composed of beside its row (PlanMapper.toPlannerPlan).
export interface PlannerPlanFacts {
  questions: PlanQuestionView[];
  ticketDrafts: PlanTicketView[];
}

// The plan as its planner reads it (get_plan, update_plan): its drafts with their ids, its questions
// and its repositories — neither its owner nor whether anyone may reassign it, which are the
// dashboard's.
export interface PlannerPlan {
  title: string;
  summary: string | null;
  status: PlanStatus;
  epicKey: string | null;
  createEpic: boolean;
  repositories: PlanRepositoryView[];
  ticketDrafts: PlanTicketView[];
  adrDrafts: PlanAdrView[];
  questions: PlanQuestionView[];
  domainTermDrafts: PlanDomainTermView[];
}

export interface PlanTicketRecord {
  id: string;
  projectId: string;
  project: ProjectRecord;
  position: number;
  origin: PlanTicketOrigin;
  type: PlanTicketType;
  title: string;
  impactedService: string;
  storyPoints: number;
  priority: Priority;
  description: string;
  ticketKey: string | null;
  // The existing branch chosen for it at Start (D136); null for a new one.
  branch: string | null;
  publishError: string | null;
  publishedAt: Date | null;
  changedAt: Date | null;
  // Its Builder ticket was cancelled: the implementation does not start it again (D80).
  implementationWithdrawnAt: Date | null;
  // Its Builder ticket is active (D80): the plan is not deleted while it is.
  inBuilder: boolean;
  // The ids of the tickets this one waits for.
  blockedBy: string[];
}

export interface PlanAdrRecord {
  id: string;
  title: string;
  tags: string[];
  body: string;
  pageId: string | null;
  pageUrl: string | null;
  publishError: string | null;
  publishedAt: Date | null;
}

export interface PlanDomainTermRecord {
  id: string;
  term: string;
  definition: string;
  publishError: string | null;
  publishedAt: Date | null;
}

// A plan and every draft of it, as stored.
export interface PlanRecord {
  id: string;
  // The member who created it: its turns and sessions run on their Runner (D34).
  owner: OwnerRef;
  title: string;
  summary: string | null;
  status: PlanStatus;
  epicKey: string | null;
  createEpic: boolean;
  harnessSessionId: string | null;
  implementationRequestedAt: Date | null;
  publishedAt: Date | null;
  // The repository the human chose to publish on, null for none: one of its repositories.
  documentationProjectId: string | null;
  // The Builder ticket the plan is of: it goes only with it. Null for a plan of Plans, or one a
  // cancel left behind.
  builderTicket: PlanBuilderTicket | null;
  createdAt: Date;
  updatedAt: Date;
  projects: ProjectRecord[];
  tickets: PlanTicketRecord[];
  adrs: PlanAdrRecord[];
  domainTerms: PlanDomainTermRecord[];
}

// A plan as the list reads it (D122): the columns of the plan its summary shows, and
// of its drafts only what the summary counts — no text. A PlanRecord is one too: a plan's page builds
// its summary from the plan it read whole, by the same rule.
export interface PlanSummaryRecord extends Pick<
  PlanRecord,
  | 'id'
  | 'owner'
  | 'title'
  | 'status'
  | 'epicKey'
  | 'createEpic'
  | 'implementationRequestedAt'
  | 'documentationProjectId'
  | 'builderTicket'
  | 'createdAt'
  | 'updatedAt'
  | 'projects'
> {
  tickets: Pick<PlanTicketRecord, 'id' | 'ticketKey' | 'changedAt'>[];
  adrs: Pick<PlanAdrRecord, 'pageUrl'>[];
  domainTerms: Pick<PlanDomainTermRecord, 'publishedAt'>[];
}

// A plan moving to another member (Reassign, D59), with its repositories, its tickets and the
// repository it publishes on.
export interface PlanReassignment extends OwnerChange {
  planId: string;
}

// What a plan's event says of it: its organization is the event's.
export interface PlanEventFacts {
  id: string;
  tenantId: string;
}

export interface NewPlan {
  owner: OwnerRef;
  title: string;
  epicKey: string | null;
  createEpic: boolean;
  projectIds: string[];
  brief: string;
  documentationProjectId: string | null;
}

export interface PlanChange {
  title?: string;
  summary?: string | null;
  epicKey?: string | null;
  createEpic?: boolean;
  // The repositories added to the plan and taken out of it, each a no-op on what is already so; the
  // repository it publishes on, when it is not one of them any more, is none in the same write.
  addProjectIds?: readonly string[];
  removeProjectIds?: readonly string[];
  documentationProjectId?: string | null;
  // What the dashboard tells the conversation of the change, for the planner's next turn, written in
  // the same transaction; null when it tells nothing.
  notice?: string | null;
}

// A deletion from Plans, as its rules read it: the plan, once its owner asks.
export interface PlanDeleteFacts {
  plan: PlanRecord;
}

// What the rules of a change of a plan read: the plan as it is, the change, its repositories once the
// change is made, and the member's projects it adds to them.
export interface PlanChangeFacts {
  plan: PlanRecord;
  input: UpdatePlanBody;
  repositories: readonly string[];
  added: readonly ProjectRecord[];
}

// A change of a plan's repositories, as PlanRepositoriesUtils reads it: the plan as it is, the
// repositories the change adds and takes out, and the member's projects.
export interface PlanRepositoriesChange {
  plan: PlanRecord;
  addProjectIds: readonly string[];
  removeProjectIds: readonly string[];
  projects: readonly ProjectRecord[];
}

// What one name the planner gives to add names, by their name or their slug, among the member's
// projects the dashboard shows.
export interface RepositoryNameMatch {
  name: string;
  projects: readonly ProjectRecord[];
}

// The repositories the planner names to add, and the member's projects the dashboard shows.
export interface NamedRepositories {
  projects: readonly ProjectRecord[];
  matches: readonly RepositoryNameMatch[];
}

// The repository a plan is asked to publish on, and the plan's repositories once it is written.
export interface DocumentationChoice {
  documentationProjectId: string | null | undefined;
  repositories: readonly string[];
}

export interface NewPlanMessage {
  planId: string;
  role: PlanMessageRole;
  content: string;
  runId: string | null;
}

// A repository of a plan, with the site of its Tickets connector, for its epics.
export interface SitedRepository {
  tickets: TicketsConnection | null;
  siteUrl: string | null;
}

// The epics read in one search: the projects of one tracker's site.
export interface EpicSearch extends Omit<TrackerEpicSearch, 'text'> {
  tracker: TrackerKind;
}

// The questions a planner turn asks: every question still open is withdrawn in the same write.
export interface NewPlanQuestions {
  planId: string;
  runId: string;
  questions: PlanQuestionInput[];
}

// A message of the human, with the answers it carries to open questions of the plan.
export interface HumanMessage {
  planId: string;
  content: string;
  answers: QuestionAnswer[];
  at: Date;
}

// The answers of a message, beside the questions of the plan still open.
export interface AnswerFacts {
  open: PlanQuestionView[];
  answers: QuestionAnswer[];
}

// A human message composed from their answers and what they wrote.
export interface HumanMessageFacts extends AnswerFacts {
  content: string | undefined;
}

// A ticket of a plan named by its key, for the Builder's list and its Start.
export interface PlannedTicketRef {
  // The plan ticket's id.
  id: string;
  ticketKey: string;
  title: string;
  projectId: string;
  position: number;
  // Imported: the plan of a Builder ticket (its T1 as the tracker has it).
  origin: PlanTicketOrigin;
  planId: string;
  planTitle: string;
  // The member whose plan it is: only theirs is discarded by a Start (D68).
  planOwnerId: string;
  projectName: string;
  // Its Builder ticket was cancelled: it enters the Builder again only with Start again (D80).
  withdrawn: boolean;
}

// A plan the implementation loop goes back to, in the organization its row names.
export interface PlanOfTenant extends TenantRef {
  planId: string;
}

// A Jira ticket to hold as the only ticket of a new plan, in one repository it belongs to.
export interface ImportTicketInput {
  // Who started it in the Builder: the plan is theirs.
  owner: OwnerRef;
  key: string;
  projectId: string;
  // The epic of the ticket, which the plan keeps: a plan of an imported ticket creates none.
  epicKey: string | null;
  // The existing branch chosen at Start (D136), which T1 keeps until its claim; null for a new one.
  branch: string | null;
}

// A new plan holding one imported ticket, already published, and the brief that starts its revision:
// none for a plan that only holds it, started without a plan.
export interface NewImportedPlan {
  owner: OwnerRef;
  title: string;
  epicKey: string | null;
  projectId: string;
  brief: string | null;
  ticket: ImportedTicketData;
  at: Date;
}

// A Step of a plan's Builder ticket, as Planning reads it: its state, in the Builder's words.
export interface PlanBuilderStep {
  state: string;
}

// The brief of an imported plan, its conversation's first message.
export interface PlanBriefMessage {
  role: 'user';
  content: string;
}

// T1 of an imported plan, as Jira has it, and the existing branch chosen for it at Start (D136).
export interface ImportedTicketData {
  ticketKey: string;
  branch: string | null;
  type: PlanTicketType;
  title: string;
  impactedService: string;
  storyPoints: number;
  priority: Priority;
  description: string;
}
