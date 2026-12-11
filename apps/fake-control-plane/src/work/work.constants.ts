import type { TicketStatus } from '@tillerly/contracts/work/work.types';
import { ACME_REPOSITORIES } from '../world/world.constants';

// The refusals of Work the fake answers: an id its world does not hold (schema rules only, D172).
export const WORK_NOT_FOUND = {
  ticket: 'TICKET_NOT_FOUND',
  humanAction: 'HUMAN_ACTION_NOT_FOUND',
} as const;

// The resolvers' tickets and the human actions of the example, by id.
export const WORK_IDS = {
  ledgerTicket: 'ticket-acme-102',
  bugTicket: 'ticket-acme-103',
  bugAction: 'human-action-acme-103',
  triageAction: 'human-action-triage',
  bugQuestion: 'stop-question-currency',
} as const;

// The statuses of a ticket no longer open: Work's `?open=true` leaves them out.
export const CLOSED_TICKET_STATUSES: ReadonlySet<TicketStatus> = new Set([
  'merged',
  'declined',
  'cancelled',
]);

// The pull request of the example's bug, on the code host.
export const BUG_PULL_REQUEST = {
  id: 42,
  url: `https://github.com/${ACME_REPOSITORIES.storefront}/pull/42`,
} as const;

// A ticket's branch, as the resolvers name it: its key under this prefix.
export const BRANCH_PREFIX = 'tillerly/';

// The words of the example's work.
export const WORK_WORDS = {
  ledgerSummary: 'settle invoices in the ledger',
  ledgerNotes: 'The settlement job reads invoices due today.',
  bugSummary: 'Checkout total rounds the VAT twice',
  bugMessage: 'The resolver stopped on ACME-103: it needs to know which currency rounds first.',
  bugTried: 'Rounded the VAT once per line; the totals of the fixtures then differ by a cent.',
  bugQuestion: 'Is the VAT rounded per line or on the total?',
  bugRecommendation: 'On the total, as the invoices print it.',
  bugWhy: 'The ledger reconciles totals: a rounding per line leaves a cent unmatched.',
  bugOptions: ['On the total', 'Per line'],
  triageMessage:
    'Groom "Checkout total rounds the VAT twice", then start it from the Builder, or close it',
} as const;

// What the example's sessions cost and lasted, by ticket.
export const WORK_FIGURES = {
  ledger: { runs: 1, costUsd: 0.62, durationMs: 540_000 },
  bug: { runs: 2, costUsd: 1.18, durationMs: 1_260_000 },
} as const;

// The parameter of Work's doors: a ticket's or a human action's id.
export const WORK_PARAM = 'id';
