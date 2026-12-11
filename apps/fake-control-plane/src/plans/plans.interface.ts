import type {
  PlanAdrView,
  PlanBuilderTicket,
  PlanDomainTermView,
  PlanMessageView,
  PlanQuestionView,
  PlanStatus,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';

// A project of the example, as a plan, a Builder ticket or a ticket names it.
export interface ExampleProject {
  name: string;
  codeHostRepo: string | null;
}

// Whose a piece of work is: their member, and their name (ownerViewSchema).
export interface WorkOwner {
  id: string;
  name: string;
}

// A plan of the fake's memory: what a write changes, from which every view of it is built. Its
// conversation, its questions and its drafts are kept as the views they are, each written whole by a
// builder.
export interface FakePlan {
  id: string;
  owner: WorkOwner;
  title: string;
  summary: string | null;
  status: PlanStatus;
  epicKey: string | null;
  createEpic: boolean;
  projectIds: string[];
  documentationProjectId: string | null;
  builderTicket: PlanBuilderTicket | null;
  messages: PlanMessageView[];
  questions: PlanQuestionView[];
  tickets: PlanTicketView[];
  adrs: PlanAdrView[];
  terms: PlanDomainTermView[];
  implementationRequestedAt: string | null;
  publishedAt: string | null;
  planningCostUsd: number;
  implementationCostUsd: number;
  createdAt: string;
  updatedAt: string;
}

// What a ticket draft keeps of its publication and its implementation when it is edited.
export interface TicketPublication {
  origin: PlanTicketView['origin'];
  ticketKey: string | null;
  publishedAt: string | null;
  changedAt: string | null;
  implementation: PlanTicketView['implementation'];
}

// The Builder ticket a plan of its own is made for (D132).
export interface BuilderTicketOfPlan {
  id: string;
  key: string;
  summary: string;
  projectId: string;
}

// A draft of a plan, by the plan's id and its own.
export interface DraftIds {
  planId: string;
  id: string;
}

// Planning's state in a tenant: its plans, the last updated first.
export interface PlansState {
  plans: FakePlan[];
}
