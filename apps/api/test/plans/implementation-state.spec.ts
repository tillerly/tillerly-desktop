import { describe, expect, test } from 'vitest';
import { PlanTicketViewsService } from '../../src/plans/implementation/plan-ticket-views.service';
import { ImplementationStateUtils } from '../../src/plans/implementation/utils/implementation-state.utils';
import type { PlanSummaryRecord } from '../../src/plans/plans.interface';
import type { TenantRef } from '../../src/tenancy/tenancy.interface';
import type { TicketRecord } from '../../src/work/work.interface';
import type { TicketStatus } from '../../src/work/work.types';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';

// A planned ticket's implementation state (`ImplementationStateUtils.stateOf`): a draft without a
// key; waiting on an unmerged blocker, ready once every blocker is merged; failed after a session
// that did not claim it; its ticket status winning once a resolver holds it, a session queued or
// not; cancelled once its Builder ticket was (D80), queued or running when started again; not
// requested. And the merged tickets counted, of a plan (`mergedCountOf`) and of a page of plans in
// one read of the resolvers' tickets (`PlanTicketViewsService.mergedCountsOf`).
const implementation = new ImplementationStateUtils();

const base = {
  ticketKey: 'ACME-2',
  requested: true,
  withdrawn: false,
  trackedStatus: null,
  lastRunStatus: null,
  blockers: [],
};

describe('ImplementationStateUtils.stateOf', () => {
  test('Given a ticket not on Jira yet, when checked, then it is a draft', () => {
    expect(implementation.stateOf({ ...base, ticketKey: null }).state).toBe('draft');
  });

  test('Given a blocker not merged, when implementation is requested, then the ticket waits for it', () => {
    expect(
      implementation.stateOf({
        ...base,
        blockers: [{ ticketKey: 'ACME-1', trackedStatus: 'pr_open' }],
      }),
    ).toEqual({ state: 'waiting', waitingFor: ['ACME-1'] });
  });

  test('Given every blocker merged, when implementation is requested, then the ticket is ready', () => {
    expect(
      implementation.stateOf({
        ...base,
        blockers: [{ ticketKey: 'ACME-1', trackedStatus: 'merged' }],
      }).state,
    ).toBe('ready');
  });

  test('Given a session that ended without taking the ticket, when checked, then it failed and is not retried by itself', () => {
    expect(implementation.stateOf({ ...base, lastRunStatus: 'succeeded' }).state).toBe('failed');
  });

  test('Given a resolver holds the ticket, when checked, then its ticket status wins', () => {
    expect(
      implementation.stateOf({ ...base, trackedStatus: 'pushed', lastRunStatus: 'succeeded' })
        .state,
    ).toBe('pushed');
  });

  test("Given a ticket whose Builder ticket was cancelled, when checked, then it is cancelled — whatever its resolvers' ticket, its sessions or its blockers — and the implementation never finds it ready (D80)", () => {
    expect(implementation.stateOf({ ...base, withdrawn: true }).state).toBe('cancelled');
    expect(
      implementation.stateOf({
        ...base,
        withdrawn: true,
        trackedStatus: 'pr_open',
        lastRunStatus: 'running',
      }).state,
    ).toBe('cancelled');
  });

  test("Given a ticket started again after its Builder ticket was cancelled, when its session is queued or running, then it is queued or running — its resolvers' ticket still cancelled — and once the session ends without taking it, cancelled again (D80)", () => {
    const restarted = { ...base, trackedStatus: 'cancelled' as const };

    expect(implementation.stateOf({ ...restarted, lastRunStatus: 'queued' }).state).toBe('queued');
    expect(implementation.stateOf({ ...restarted, lastRunStatus: 'running' }).state).toBe(
      'running',
    );
    expect(implementation.stateOf({ ...restarted, lastRunStatus: 'failed' }).state).toBe(
      'cancelled',
    );
  });

  test('Given a ticket a resolver holds, when a session of it is queued, then its ticket status still wins', () => {
    expect(
      implementation.stateOf({ ...base, trackedStatus: 'pr_open', lastRunStatus: 'queued' }).state,
    ).toBe('pr_open');
  });

  test('Given implementation not requested, when checked, then the ticket is not requested', () => {
    expect(implementation.stateOf({ ...base, requested: false }).state).toBe('not_requested');
  });
});

// A ticket of the resolvers, in the status given.
const tracked = (key: string, status: TicketStatus): TicketRecord => ({
  id: `ticket-${key}`,
  owner: { tenantId: 'org-1', memberId: 'member-1' },
  projectId: 'p-checkout',
  key,
  slot: 1,
  branch: null,
  pullRequestId: null,
  headCommit: null,
  status,
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: new Date(0),
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

// A plan of the list, by the keys of its tickets (null: not published).
const listed = (keys: (string | null)[]): Pick<PlanSummaryRecord, 'tickets'> => ({
  tickets: keys.map((ticketKey, index) => ({ id: `t-${index}`, ticketKey, changedAt: null })),
});

describe('ImplementationStateUtils.mergedCountOf', () => {
  test('Given a draft, a ticket at review and two merged, when counted, then two are merged', () => {
    expect(
      implementation.mergedCountOf(
        [
          { ticketKey: null },
          { ticketKey: 'ACME-1' },
          { ticketKey: 'ACME-2' },
          { ticketKey: 'ACME-3' },
        ],
        [tracked('ACME-1', 'pr_open'), tracked('ACME-2', 'merged'), tracked('ACME-3', 'merged')],
      ),
    ).toBe(2);
  });

  test('Given a published ticket no resolver claimed, when counted, then it is not merged', () => {
    expect(implementation.mergedCountOf([{ ticketKey: 'ACME-4' }], [])).toBe(0);
  });
});

describe('PlanTicketViewsService.mergedCountsOf: the merged tickets of a page of plans', () => {
  test("Given a page of three plans, when the list counts their merged tickets, then it reads the resolvers' tickets once, by every key published, and counts each plan's", async () => {
    const reads: (readonly string[])[] = [];
    const tickets = {
      byKeys: (_: TenantRef, keys: readonly string[]) => {
        reads.push(keys);
        return Promise.resolve([tracked('ACME-1', 'merged'), tracked('ACME-2', 'in_progress')]);
      },
    } as unknown as TicketQueriesService;
    const views = new PlanTicketViewsService(
      tickets,
      undefined as never,
      undefined as never,
      implementation,
      undefined as never,
      undefined as never,
    );

    const counts = await views.mergedCountsOf({ tenantId: 'org-1' }, [
      listed(['ACME-1', 'ACME-2']),
      listed([null]),
      listed(['ACME-3']),
    ]);

    expect(counts).toEqual([1, 0, 0]);
    expect(reads).toEqual([['ACME-1', 'ACME-2', 'ACME-3']]);
  });
});
