import type {
  BuilderStepView,
  BuilderTicketOrigin,
  BuilderTicketStatus,
  BuilderTicketView,
  BuilderTimelineEntry,
} from '@tillerly/contracts/builder/builder.types';
import type { WorkOwner } from '../plans/plans.interface';

// A Builder ticket of the fake's memory: what a write changes, from which its views are built for
// whoever reads it.
export interface FakeBuilderTicket {
  id: string;
  owner: WorkOwner;
  key: string;
  summary: string;
  projectId: string;
  origin: BuilderTicketOrigin;
  planId: string | null;
  planTicket: BuilderTicketView['planTicket'];
  status: BuilderTicketStatus;
  steps: BuilderStepView[];
  qaDoneCommit: string | null;
  deliveryTicket: BuilderTicketView['deliveryTicket'];
  timeline: BuilderTimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

// The Builder's state in a tenant.
export interface BuilderState {
  tickets: FakeBuilderTicket[];
}

// A ticket started: whose, which, where, its plan and its first session.
export interface StartedTicket {
  id: string;
  owner: WorkOwner;
  key: string;
  summary: string;
  projectId: string;
  planId: string | null;
  runId: string;
  withPlan: boolean | undefined;
  at: string;
}
