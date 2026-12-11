import type { BuilderTicketRecord } from '../../src/builder/builder.interface';
import type { PlanOpenWork } from '../../src/reassign/reassign.interface';
import type { PlanWorkRun } from '../../src/runs/runs.interface';
import type { TicketRecord } from '../../src/work/work.interface';
import { planOf } from '../plans/plan-fixtures';
import { OWNER } from '../tenancy/owner-fixtures';
import type { HumanActionView } from '../../src/work/human-actions/human-actions.types';

// A plan's open work as a Reassign reads it: an active Builder ticket, a resolvers' ticket, a human
// action and sessions, each on the project given.
export const builderTicket = (change: Partial<BuilderTicketRecord> = {}): BuilderTicketRecord => ({
  id: 'bt-1',
  tenantId: OWNER.tenantId,
  owner: OWNER,
  key: 'PAY-1',
  summary: 'Show the fee',
  projectId: 'p-checkout',
  projectName: 'checkout',
  origin: 'planned',
  planId: null,
  planTicket: null,
  status: 'active',
  qaDoneCommit: null,
  qaDoneAt: null,
  closedAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  steps: [],
  ...change,
});

export const deliveryTicket = (change: Partial<TicketRecord> = {}): TicketRecord => ({
  id: 'ticket-1',
  owner: OWNER,
  projectId: 'p-checkout',
  key: 'PAY-1',
  slot: 2,
  branch: 'feat/PAY-1',
  pullRequestId: 42,
  headCommit: 'abc123',
  status: 'pr_open',
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date(0),
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...change,
});

export const humanAction = (change: Partial<HumanActionView> = {}): HumanActionView => ({
  id: 'action-1',
  projectId: 'p-checkout',
  projectName: 'checkout',
  codeHostRepo: 'acme/checkout',
  actorType: 'resolver',
  slot: 2,
  ticketKey: 'PAY-1',
  pullRequestId: 42,
  pullRequestUrl: null,
  runId: null,
  message: 'Choose the rounding',
  done: false,
  doneAt: null,
  createdAt: new Date(0).toISOString(),
  stop: null,
  ...change,
});

export const workRun = (change: Partial<PlanWorkRun> = {}): PlanWorkRun => ({
  id: 'run-1',
  status: 'queued',
  actorType: 'resolver',
  slot: 2,
  projectId: 'p-checkout',
  ticketKey: 'PAY-1',
  ...change,
});

export const openWork = (change: Partial<PlanOpenWork> = {}): PlanOpenWork => ({
  plan: planOf(),
  builderTickets: [],
  deliveryTickets: [],
  humanActions: [],
  runs: [],
  ...change,
});
