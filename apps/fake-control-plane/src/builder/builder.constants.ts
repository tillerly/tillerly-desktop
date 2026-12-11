import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  BuilderStepState,
  BuilderTicketStatus,
  WithPlanKey,
} from '@tillerly/contracts/builder/builder.types';
import { TICKET_KEY_SLOT } from '@tillerly/contracts/connectors/trackers/trackers.constants';
import { ACME_TICKETS, ACME_TRACKER_PROJECT } from '../world/world.constants';

const TRACKER_SITE = 'https://acme-tracker.example.com';

// The refusal of a Builder ticket the fake's world does not hold (schema rules only, D172).
export const BUILDER_NOT_FOUND = 'BUILDER_TICKET_NOT_FOUND';

export const BUILDER_PARAM = 'id';
export const BUILDER_ID_PREFIX = 'builder';

// Who Start puts to work first (D132): the planner, which reviews the ticket in a plan of its own —
// unless the member starts it without a plan, and a resolver starts at once. Absent: with a plan.
export const FIRST_ACTOR: Record<WithPlanKey, ActorType> = {
  true: 'planner',
  undefined: 'planner',
  false: 'resolver',
};

// The states of the seven Steps of a ticket just started (BUILDER_FLOW: plan, publish, resolve,
// pull_request, ci, qa, merge): its first session running.
export const STARTED_STEPS: Record<WithPlanKey, readonly BuilderStepState[]> = {
  true: ['running', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending'],
  undefined: ['running', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending'],
  false: ['skipped', 'skipped', 'running', 'pending', 'pending', 'pending', 'pending'],
};

// The states of the example's tickets: ACME-101's plan waits for its owner's answer; ACME-102 was
// started without a plan and its resolver runs.
export const CHECKOUT_STEPS: readonly BuilderStepState[] = [
  'needs_you',
  'pending',
  'pending',
  'pending',
  'pending',
  'pending',
  'pending',
];
export const LEDGER_STEPS = STARTED_STEPS.false;

// The Steps a ticket has gone past: the first one not among them is its current Step.
export const PASSED_STEP_STATES: ReadonlySet<BuilderStepState> = new Set(['done', 'skipped']);

// The Steps a session reached: started once, its session named in their detail.
export const REACHED_STEP_STATES: ReadonlySet<BuilderStepState> = new Set([
  'running',
  'waiting',
  'needs_you',
  'done',
  'failed',
  'closed',
]);

// The statuses of a ticket with a current Step: an active one.
export const ACTIVE_STATUSES: ReadonlySet<BuilderTicketStatus> = new Set(['active']);

// The code host of the example's repositories, as the Builder's list names it.
export const EXAMPLE_CODE_HOST = { key: 'github', name: 'GitHub' } as const;

// The QA Step, which QA done marks done on the head commit it names.
export const QA_STEP = 'qa';

// The head commit QA done is recorded on, when no build said one: the fake follows no code host.
export const UNKNOWN_COMMIT = 'HEAD';

// The tracker the example's tickets are read on: its site, its search, the page of a ticket.
export const EXAMPLE_TRACKER = {
  tracker: 'jira',
  siteUrl: TRACKER_SITE,
  query: `project = ${ACME_TRACKER_PROJECT} AND statusCategory != Done`,
  ticketPage: `${TRACKER_SITE}/browse/${TICKET_KEY_SLOT}`,
  projectKey: ACME_TRACKER_PROJECT,
  account: { id: 'account-robin', name: 'Robin Example' },
} as const;

// The tickets of the example's tracker, as the Builder's list reads them.
export const EXAMPLE_TRACKER_TICKETS = [
  {
    key: ACME_TICKETS.checkout,
    summary: 'Pay by invoice at checkout',
    issueType: 'Story',
    priority: 'High',
  },
  {
    key: ACME_TICKETS.ledger,
    summary: 'Settle invoices in the ledger',
    issueType: 'Task',
    priority: 'Medium',
  },
  {
    key: ACME_TICKETS.bug,
    summary: 'Checkout total rounds the VAT twice',
    issueType: 'Bug',
    priority: 'Highest',
  },
  {
    key: 'ACME-104',
    summary: 'Show the invoice terms on the receipt',
    issueType: 'Story',
    priority: 'Low',
  },
] as const;

// The sprint the example's tickets are in.
export const EXAMPLE_SPRINT = { id: 7, name: 'Sprint 7', state: 'active' } as const;
