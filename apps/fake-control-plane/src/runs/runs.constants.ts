import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { CHECKOUT_PLAN } from '../plans/plans.constants';
import { ACME_IDS, ACME_TICKETS } from '../world/world.constants';
import type { ExampleRun } from './runs.interface';
import type { ReportedResult } from './runs.types';

// The refusal of a run that is not the tenant's, or that no Runner of the caller holds (404, as the
// API's RunNotFound): the Runner reads a 404 on a report as a run it may forget.
export const RUN_NOT_FOUND = 'RUN_NOT_FOUND';

// A run's status as a state machine (condition 4): where each moves. A queued run starts when its
// Runner accepts it, or ends — cancelled, or failed when its Runner could not start it —; a running
// one ends; an ended one moves no more.
export const RUN_TRANSITIONS: Record<RunStatus, readonly RunStatus[]> = {
  queued: ['running', 'cancelled', 'failed'],
  running: ['succeeded', 'failed', 'cancelled'],
  succeeded: [],
  failed: [],
  cancelled: [],
};

// The parameter of a run's doors (`/api/tenants/:tenantId/runs/:id`,
// `/api/runner/runs/:id/<report>`).
export const RUN_PARAM = 'id';

// The harness and the model the example's sessions run with.
export const EXAMPLE_HARNESS = { key: 'claude', version: '2.1.280', model: 'sonnet' } as const;

// How long a session of the fake may run, as an actor's profile says it (60 minutes).
export const EXAMPLE_TIMEOUT_MS = 60 * 60 * 1000;

// The name of an actor's slot 1, as SlotNameUtils names it.
export const SLOT_NAMES: Record<ActorType, string> = {
  triage: 'Triage',
  resolver: 'Resolver 1',
  planner: 'Planner',
  publisher: 'Publisher',
};

// The actor of each type in the example's tenants.
export const ACTOR_IDS: Record<ActorType, string> = {
  triage: ACME_IDS.triageActor,
  resolver: ACME_IDS.resolverActor,
  planner: ACME_IDS.plannerActor,
  publisher: ACME_IDS.publisherActor,
};

// The example's plans by id, as a run names its plan.
export const EXAMPLE_PLAN_TITLES: ReadonlyMap<string, string> = new Map([
  [ACME_IDS.checkoutPlan, CHECKOUT_PLAN.title],
]);

// A run whose harness ended with no outcome: nothing it cost or said.
export const NO_RESULT: NonNullable<ReportedResult> = {
  type: 'result',
  isError: true,
  permissionDenials: [],
};

// The first line of every example's log.
const SESSION_STARTED = 'Session started';

// Why a session waits, as the API's dispatch says it (runner_not_paired, runner_offline).
export const BLOCKED_NO_RUNNER = 'No Runner of yours is connected: pair one from Settings › Runner';

// A run queued by the dashboard, before its Runner accepted it: the words the fake writes first in
// its log.
export const QUEUED_LINE = 'Queued by the fake control plane';

// The runs of Acme's example: a triage and a planner's turn that ended, a resolver's session
// running on the Permission request it waits for, and one that failed.
export const EXAMPLE_RUNS: readonly ExampleRun[] = [
  {
    id: ACME_IDS.triageEnded,
    actorType: 'triage',
    status: 'succeeded',
    projectId: ACME_IDS.storefront,
    planId: null,
    ticketKeys: [ACME_TICKETS.bug],
    queuedHoursAgo: 26,
    durationMs: 312_000,
    costUsd: 0.84,
    summary: `Filed ${ACME_TICKETS.bug}: the checkout times out when the payment provider is slow.`,
    error: null,
    logs: [
      { kind: 'system', message: SESSION_STARTED },
      { kind: 'tool', message: 'claim_error_signature' },
      { kind: 'text', message: 'The payment step retries without a deadline.' },
      { kind: 'result', message: `Filed ${ACME_TICKETS.bug}` },
    ],
  },
  {
    id: ACME_IDS.plannerEnded,
    actorType: 'planner',
    status: 'succeeded',
    projectId: null,
    planId: ACME_IDS.checkoutPlan,
    ticketKeys: [],
    queuedHoursAgo: 5,
    durationMs: 184_000,
    costUsd: 0.52,
    summary: 'Drafted three tickets and an ADR for the checkout retries.',
    error: null,
    logs: [
      { kind: 'system', message: SESSION_STARTED },
      { kind: 'tool', message: 'save_ticket_draft' },
      { kind: 'result', message: 'Drafted the plan' },
    ],
  },
  {
    id: ACME_IDS.resolverRunning,
    actorType: 'resolver',
    status: 'running',
    projectId: ACME_IDS.ledger,
    planId: null,
    ticketKeys: [ACME_TICKETS.ledger],
    queuedHoursAgo: 1,
    durationMs: null,
    costUsd: null,
    summary: null,
    error: null,
    logs: [
      { kind: 'system', message: SESSION_STARTED },
      { kind: 'text', message: 'Waiting for a Permission request to be answered.' },
    ],
  },
  {
    id: ACME_IDS.resolverFailed,
    actorType: 'resolver',
    status: 'failed',
    projectId: ACME_IDS.storefront,
    planId: null,
    ticketKeys: [ACME_TICKETS.checkout],
    queuedHoursAgo: 50,
    durationMs: 95_000,
    costUsd: 0.31,
    summary: null,
    error: 'The session stopped: the tests need a database the sandbox cannot reach.',
    logs: [
      { kind: 'system', message: SESSION_STARTED },
      { kind: 'stderr', message: 'connect ECONNREFUSED 127.0.0.1:5432' },
    ],
  },
];
