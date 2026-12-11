import { EXAMPLE_PERMISSION_REQUEST } from '../../src/permission-requests/permission-requests.constants';
import { PLAN_ROW_IDS } from '../../src/plans/plans.constants';
import { WORK_IDS } from '../../src/work/work.constants';
import { ACME_IDS, SAM_IN_ACME } from '../../src/world/world.constants';
import type { RouteExample } from '../support/support.interface';

const OK = 200;
const CREATED = 201;
const NO_CONTENT = 204;

const PLAN = `/api/plans/${ACME_IDS.checkoutPlan}`;

// A ticket draft as the dashboard sends one.
const TICKET_DRAFT = {
  projectId: ACME_IDS.storefront,
  type: 'task',
  title: 'show the invoice terms',
  impactedService: 'receipt',
  storyPoints: 2,
  description: '## Context\nThe receipt names the terms.',
};

// Every route of Planning, the Builder, Work, the Permission requests and Reassign, in an order that
// runs on a fresh world: the reads, the writes, then the deletions.
export const PLANS_EXAMPLES: RouteExample[] = [
  { door: 'GET /api/plans', path: '/api/plans', status: OK },
  {
    door: 'POST /api/plans',
    path: '/api/plans',
    body: {
      title: 'Refund an invoice',
      projectIds: [ACME_IDS.ledger],
      brief: 'Refund an invoice paid by mistake.',
    },
    status: CREATED,
  },
  {
    door: 'GET /api/plans/epics',
    path: `/api/plans/epics?projectIds=${ACME_IDS.storefront}`,
    status: OK,
  },
  { door: 'GET /api/plans/:id', path: PLAN, status: OK },
  {
    door: 'PATCH /api/plans/:id',
    path: PLAN,
    body: { summary: 'Invoices at checkout, settled in 30 days.' },
    status: OK,
  },
  {
    door: 'POST /api/plans/:id/messages',
    path: `${PLAN}/messages`,
    body: { answers: [{ questionId: PLAN_ROW_IDS.question, answer: '30 days' }] },
    status: CREATED,
  },
  {
    door: 'POST /api/plans/:id/tickets',
    path: `${PLAN}/tickets`,
    body: TICKET_DRAFT,
    status: CREATED,
  },
  {
    door: 'PATCH /api/plans/:id/tickets/:ticketId',
    path: `${PLAN}/tickets/${PLAN_ROW_IDS.checkoutTicket}`,
    body: TICKET_DRAFT,
    status: OK,
  },
  {
    door: 'POST /api/plans/:id/adrs',
    path: `${PLAN}/adrs`,
    body: { title: 'Invoices last 30 days', tags: ['payments', 'terms'], body: 'Thirty days.' },
    status: CREATED,
  },
  {
    door: 'PATCH /api/plans/:id/adrs/:adrId',
    path: `${PLAN}/adrs/${PLAN_ROW_IDS.adr}`,
    body: { title: 'The ledger settles invoices', tags: ['payments', 'ledger'], body: 'It does.' },
    status: OK,
  },
  {
    door: 'POST /api/plans/:id/domain-terms',
    path: `${PLAN}/domain-terms`,
    body: { term: 'Terms', definition: 'How long a customer has to pay an invoice.' },
    status: CREATED,
  },
  {
    door: 'PATCH /api/plans/:id/domain-terms/:termId',
    path: `${PLAN}/domain-terms/${PLAN_ROW_IDS.term}`,
    body: { term: 'Invoice', definition: 'A payment due within its terms.' },
    status: OK,
  },
  { door: 'POST /api/plans/:id/publish', path: `${PLAN}/publish`, body: {}, status: NO_CONTENT },
  {
    door: 'POST /api/plans/:id/tickets/:ticketId/implement',
    path: `${PLAN}/tickets/${PLAN_ROW_IDS.checkoutTicket}/implement`,
    body: {},
    status: NO_CONTENT,
  },
  {
    door: 'POST /api/plans/:id/implement',
    path: `${PLAN}/implement`,
    body: {},
    status: NO_CONTENT,
  },
  { door: 'GET /api/plans/:id/assignees', path: `${PLAN}/assignees`, status: OK },
  {
    door: 'POST /api/plans/:id/reassign',
    path: `${PLAN}/reassign`,
    body: { memberId: SAM_IN_ACME.id },
    status: NO_CONTENT,
  },
  { door: 'GET /api/builder-tickets', path: '/api/builder-tickets', status: OK },
  {
    door: 'GET /api/builder-tickets/:id',
    path: `/api/builder-tickets/${ACME_IDS.builderCheckout}`,
    status: OK,
  },
  {
    door: 'POST /api/builder-tickets',
    path: '/api/builder-tickets',
    body: { key: 'ACME-104', projectId: ACME_IDS.storefront },
    status: CREATED,
  },
  {
    door: 'POST /api/builder-tickets/:id/qa-done',
    path: `/api/builder-tickets/${ACME_IDS.builderCheckout}/qa-done`,
    body: {},
    status: CREATED,
  },
  { door: 'GET /api/project-tickets', path: '/api/project-tickets', status: OK },
  { door: 'GET /api/tickets', path: '/api/tickets?open=true', status: OK },
  { door: 'GET /api/tickets/:id', path: `/api/tickets/${WORK_IDS.ledgerTicket}`, status: OK },
  {
    door: 'PATCH /api/tickets/:id',
    path: `/api/tickets/${WORK_IDS.ledgerTicket}`,
    body: { notes: 'The job runs at midnight.' },
    status: OK,
  },
  {
    door: 'POST /api/tickets/:id/resume',
    path: `/api/tickets/${WORK_IDS.bugTicket}/resume`,
    body: {},
    status: CREATED,
  },
  { door: 'GET /api/human-actions', path: '/api/human-actions?done=false', status: OK },
  {
    door: 'POST /api/human-actions/:id/done',
    path: `/api/human-actions/${WORK_IDS.triageAction}/done`,
    body: {},
    status: CREATED,
  },
  {
    door: 'POST /api/human-actions/:id/reopen',
    path: `/api/human-actions/${WORK_IDS.triageAction}/reopen`,
    body: {},
    status: CREATED,
  },
  {
    door: 'POST /api/human-actions/:id/answers',
    path: `/api/human-actions/${WORK_IDS.bugAction}/answers`,
    body: { answers: [{ questionId: WORK_IDS.bugQuestion, answer: 'On the total' }] },
    status: CREATED,
  },
  {
    door: 'GET /api/permission-requests',
    path: '/api/permission-requests?status=pending',
    status: OK,
  },
  {
    door: 'POST /api/permission-requests/:id/answer',
    path: `/api/permission-requests/${EXAMPLE_PERMISSION_REQUEST.id}/answer`,
    body: { answer: 'once' },
    status: OK,
  },
  {
    door: 'POST /api/runner/runs/:id/permission-requests',
    path: `/api/runner/runs/${ACME_IDS.resolverRunning}/permission-requests`,
    body: {
      id: '0b7e5a52-3c1d-4e8f-9a2b-6c4d8e1f3a5b',
      kind: 'destination',
      target: 'registry.example.com:443',
      detail: null,
    },
    as: 'runner',
    status: NO_CONTENT,
  },
  {
    door: 'DELETE /api/plans/:id/tickets/:ticketId',
    path: `${PLAN}/tickets/${PLAN_ROW_IDS.ledgerTicket}`,
    status: NO_CONTENT,
  },
  {
    door: 'DELETE /api/plans/:id/adrs/:adrId',
    path: `${PLAN}/adrs/${PLAN_ROW_IDS.adr}`,
    status: NO_CONTENT,
  },
  {
    door: 'DELETE /api/plans/:id/domain-terms/:termId',
    path: `${PLAN}/domain-terms/${PLAN_ROW_IDS.term}`,
    status: NO_CONTENT,
  },
  {
    door: 'DELETE /api/builder-tickets/:id',
    path: `/api/builder-tickets/${ACME_IDS.builderLedger}`,
    status: NO_CONTENT,
  },
  {
    door: 'DELETE /api/tickets/:id',
    path: `/api/tickets/${WORK_IDS.ledgerTicket}`,
    status: NO_CONTENT,
  },
  { door: 'DELETE /api/plans/:id', path: PLAN, status: NO_CONTENT },
];
