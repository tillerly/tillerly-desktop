import { ACME_IDS, ACME_REPOSITORIES } from '../world/world.constants';
import type { ExampleProject, TicketPublication } from './plans.interface';

// The refusals of Planning the fake answers: an id its world does not hold (schema rules only,
// D172).
export const PLANS_NOT_FOUND = {
  plan: 'PLAN_NOT_FOUND',
  ticket: 'TICKET_DRAFT_NOT_FOUND',
  adr: 'ADR_DRAFT_NOT_FOUND',
  term: 'DOMAIN_TERM_NOT_FOUND',
  member: 'MEMBER_NOT_FOUND',
} as const;

// The parameters of the plans' doors: a plan's (`/api/tenants/:tenantId/plans/:id`), and a draft's
// by its kind.
export const PLAN_PARAM = 'id';
export const DRAFT_PARAMS = { ticket: 'ticketId', adr: 'adrId', term: 'termId' } as const;

// The projects of the example by id, as a plan, a Builder ticket or a ticket names them: their name
// and their repository on the code host. A project of another id is named by its id.
export const EXAMPLE_PROJECTS: ReadonlyMap<string, ExampleProject> = new Map([
  [ACME_IDS.storefront, { name: 'storefront', codeHostRepo: ACME_REPOSITORIES.storefront }],
  [ACME_IDS.ledger, { name: 'ledger', codeHostRepo: ACME_REPOSITORIES.ledger }],
]);

// The rows of the example's plan, by id.
export const PLAN_ROW_IDS = {
  checkoutTicket: 'plan-ticket-checkout',
  ledgerTicket: 'plan-ticket-ledger',
  adr: 'plan-adr-invoices',
  term: 'plan-term-invoice',
  brief: 'plan-message-brief',
  reply: 'plan-message-reply',
  question: 'plan-question-terms',
} as const;

// The prefixes of the ids a write gives a row (AcmeWorld.nextId).
export const PLAN_ID_PREFIXES = {
  plan: 'plan',
  ticket: 'plan-ticket',
  adr: 'plan-adr',
  term: 'plan-term',
  message: 'plan-message',
} as const;

// The words of the example's plan.
export const CHECKOUT_PLAN = {
  title: 'Pay by invoice at checkout',
  brief:
    'Let a business customer pay by invoice at checkout, settled in the ledger within 30 days.',
  summary: 'Invoices as a payment method: offered at checkout, recorded and settled in the ledger.',
  reply:
    'I read both repositories. Two tickets: the checkout offers the invoice, the ledger settles it.',
  question: 'Which payment terms does an invoice offer?',
  recommendation: '30 days, the terms the ledger already reconciles.',
  why: 'The ledger settles at 30 days today: any other term needs a change there first.',
  options: ['30 days', '60 days'],
} as const;

// The ticket drafts, the ADR and the domain term of the example's plan.
export const CHECKOUT_DRAFTS = {
  checkoutTitle: 'offer invoices at checkout',
  checkoutService: 'checkout',
  checkoutDescription: '## Context\nA business customer pays by invoice.\n\n## Changes\nOffer it.',
  ledgerTitle: 'settle invoices in the ledger',
  ledgerService: 'settlement',
  ledgerDescription: '## Context\nAn invoice is settled within 30 days.\n\n## Changes\nRecord it.',
  adrTitle: 'Invoices are settled by the ledger',
  adrTags: ['payments', 'ledger'],
  adrBody: 'The ledger owns the settlement of an invoice: the checkout only records the order.',
  term: 'Invoice',
  definition: 'A payment method: the customer pays within the terms after the order is placed.',
} as const;

// The epics a new plan may choose, on the example's tracker.
export const EXAMPLE_EPICS = [
  { key: 'ACME-100', summary: 'Business customers' },
  { key: 'ACME-90', summary: 'Checkout 2027' },
] as const;

// Where a ticket draft is before anything implements it.
export const NOT_IMPLEMENTED: TicketPublication['implementation'] = {
  state: 'draft',
  waitingFor: [],
  runId: null,
  pullRequestId: null,
  pullRequestUrl: null,
};

// Where a ticket published is, until its implementation is asked for.
export const PUBLISHED_NOT_REQUESTED: TicketPublication['implementation'] = {
  state: 'not_requested',
  waitingFor: [],
  runId: null,
  pullRequestId: null,
  pullRequestUrl: null,
};

// Where a ticket is once its implementation is asked for: waiting for a resolver (the API's loop
// queues it; the fake starts no session of its own).
export const WAITING_FOR_A_RESOLVER: TicketPublication['implementation'] = {
  state: 'waiting',
  waitingFor: [],
  runId: null,
  pullRequestId: null,
  pullRequestUrl: null,
};

// The first key a published ticket of a plan is given on the example's tracker, counted up.
export const FIRST_PUBLISHED_KEY = 200;

// The costs of the example's plan, in dollars.
export const CHECKOUT_COSTS = { planning: 0.84, implementation: 0 } as const;
