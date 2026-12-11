import type { PlanRecord, PlanTicketRecord } from '../plans.interface';
import type { PlanTicketType, Priority } from '../plans.types';
import type { AdrDraftBody, DomainTermBody, TicketDraftBody } from './drafts.types';

export interface DraftRef {
  planId: string;
  id: string;
}

export interface TicketDraftSave {
  planId: string;
  id?: string;
  input: TicketDraftBody;
}

export interface AdrDraftSave {
  planId: string;
  id?: string;
  input: AdrDraftBody;
}

export interface DomainTermSave {
  planId: string;
  id?: string;
  input: DomainTermBody;
}

// Where a saved ticket and the others land: null is the saved ticket, whose id a new ticket gets
// in the same write.
export interface TicketPlacement {
  id: string | null;
  position: number;
  // A published ticket whose T<N> moves has a new Jira summary.
  changed: boolean;
}

// The placement of a ticket that already exists: every one, once a ticket is deleted.
export interface ExistingTicketPlacement extends TicketPlacement {
  id: string;
}

interface TicketDraftData {
  projectId: string;
  type: PlanTicketType;
  title: string;
  impactedService: string;
  storyPoints: number;
  priority: Priority;
  description: string;
}

export interface TicketDraftWrite {
  planId: string;
  // The ticket edited; null for a new one.
  existingId: string | null;
  data: TicketDraftData;
  position: number;
  changed: boolean;
  blockedBy: string[];
  placements: TicketPlacement[];
  at: Date;
}

export interface AdrDraftData {
  title: string;
  tags: string[];
  body: string;
}

export interface DomainTermData {
  term: string;
  definition: string;
}

// What the rules of a saved ticket read: the plan, the ticket as it is, and where it would land.
// Where one of the other tickets lands when a ticket is saved at a position.
export interface TicketLanding {
  ticket: PlanTicketRecord;
  position: number;
}

export interface TicketSaveFacts {
  plan: PlanRecord;
  id: string | undefined;
  existing: PlanTicketRecord | undefined;
  input: TicketDraftBody;
  others: PlanTicketRecord[];
  position: number;
  // The blocking tickets asked that are not tickets of the plan.
  unknownBlockers: string[];
  // The blockers, at the positions they will have.
  blockers: { id: string; position: number }[];
  // The tickets waiting for this one that would land at or before it.
  earlyDependents: PlanTicketRecord[];
}

export interface TicketFactsInput {
  plan: PlanRecord;
  id: string | undefined;
  input: TicketDraftBody;
}

export interface DependencyFacts {
  ticketId: string | null;
  position: number;
  blockers: { id: string; position: number }[];
}

export interface PublishedFields {
  title: string;
  impactedService: string;
  storyPoints: number;
  priority: Priority;
  description: string;
  position: number;
  blockedBy: string[];
}

export interface PublishedChange {
  before: PublishedFields;
  after: PublishedFields;
}

// A published ticket saved with fewer blockers: the links it lost on Jira.
export interface LinkRemoval {
  plan: PlanRecord;
  ticket: PlanTicketRecord;
  blockedBy: string[];
}
