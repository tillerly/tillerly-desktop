import type { PlanAdrRecord, PlanRecord, PlanTicketRecord } from '../../src/plans/plans.interface';
import { projectRecord, ticketsOf } from '../projects/project-fixtures';
import { OWNER } from '../tenancy/owner-fixtures';

// The records of Planning the unit tests build: a ticket draft, an ADR, a domain term and a plan,
// each as the test changes it.
//
// A ticket draft of checkout, not published.
export const planTicket = (change: Partial<PlanTicketRecord> = {}): PlanTicketRecord => ({
  id: 'ticket-1',
  projectId: 'p-checkout',
  project: projectRecord('checkout', { tickets: ticketsOf({ label: 'checkout' }) }),
  position: 1,
  origin: 'planned',
  type: 'story',
  title: 'retry on a timeout',
  impactedService: 'orders',
  storyPoints: 3,
  priority: 'Medium',
  description: '## Context',
  ticketKey: null,
  branch: null,
  publishError: null,
  publishedAt: null,
  changedAt: null,
  implementationWithdrawnAt: null,
  inBuilder: false,
  blockedBy: [],
  ...change,
});

export const ADR: PlanAdrRecord = {
  id: 'adr-1',
  title: 'Retry with backoff',
  tags: ['resilience', 'checkout'],
  body: '## Context',
  pageId: null,
  pageUrl: null,
  publishError: null,
  publishedAt: null,
};

export const TERM = {
  id: 'term-1',
  term: 'Retry',
  definition: 'Another attempt',
  publishedAt: null,
  publishError: null,
};

// A draft plan with one ticket, on the repositories given.
export const planOf = (change: Partial<PlanRecord> = {}): PlanRecord => ({
  id: 'plan-1',
  owner: OWNER,
  title: 'Checkout retries',
  summary: null,
  status: 'draft',
  epicKey: null,
  createEpic: true,
  harnessSessionId: null,
  implementationRequestedAt: null,
  publishedAt: null,
  documentationProjectId: null,
  builderTicket: null,
  createdAt: new Date('2026-10-04T08:00:00Z'),
  updatedAt: new Date('2026-10-04T08:00:00Z'),
  projects: [],
  tickets: [planTicket()],
  adrs: [],
  domainTerms: [],
  ...change,
});
