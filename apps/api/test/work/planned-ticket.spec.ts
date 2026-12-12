import { describe, expect, test } from 'vitest';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import type { TicketRunFacts } from '../../src/work/work.interface';
import type { StartedForTicket } from '../../src/runs/runs.interface';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';

// `PlannedTicketUtils`: what a claim records from the session's run — the summary of the ticket it
// was started for, none for another key or a session started for none; the branch its job named,
// the one chosen at Start else a new one, none for another key (D136) —, and the plan a ticket
// implements, the newest planned session's.

const planned = new PlannedTicketUtils(new TicketBranchUtils());

const session = (queuedAt: string, planId: string | null): TicketRunFacts => ({
  status: 'succeeded',
  costUsd: null,
  durationMs: null,
  finishedAt: null,
  queuedAt: new Date(queuedAt),
  planId,
});

// The planned story a session was started for, on a branch chosen at Start or none.
const startedOn = (key: string | null, branch: string | null): StartedForTicket => ({
  key,
  summary: key === null ? 'Unpublished' : 'Show the fee',
  type: 'story',
  branch,
  builderStartedAt: null,
});

describe('PlannedTicketUtils', () => {
  test('Given a session started for a ticket, when it claims that ticket, then its summary is recorded; of another key, or with no ticket, none', () => {
    const startedFor = startedOn('PAY-1', null);

    expect(planned.summaryOf('PAY-1', startedFor)).toBe('Show the fee');
    expect(planned.summaryOf('PAY-2', startedFor)).toBeNull();
    expect(planned.summaryOf('PAY-1', startedOn(null, null))).toBeNull();
    expect(planned.summaryOf('PAY-1', null)).toBeNull();
  });

  test('Given a session started for a ticket, when it claims that ticket, then the branch its job named is recorded — the one chosen at Start, else a new one —; of another key, none (D136)', () => {
    expect(planned.branchOf('PAY-1', startedOn('PAY-1', 'PAY-1-spike'), null)).toBe('PAY-1-spike');
    expect(planned.branchOf('PAY-1', startedOn('PAY-1', null), null)).toBe('feat/PAY-1');
    expect(planned.branchOf('PAY-2', startedOn('PAY-1', 'PAY-1-spike'), null)).toBeNull();
    expect(planned.branchOf('PAY-1', null, null)).toBeNull();
  });

  test('Given the sessions that claimed a ticket, when its plan is asked, then it is the plan of the newest planned one', () => {
    expect(
      planned.planOf([
        session('2026-10-01T08:00:00Z', 'plan-old'),
        session('2026-10-03T08:00:00Z', null),
        session('2026-10-02T08:00:00Z', 'plan-new'),
      ]),
    ).toBe('plan-new');
    expect(planned.planOf([session('2026-10-01T08:00:00Z', null)])).toBeNull();
    expect(planned.planOf([])).toBeNull();
  });
});
