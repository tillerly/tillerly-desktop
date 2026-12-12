import { describe, expect, test } from 'vitest';
import type { MergedBuilderTicket } from '../../src/builder/builder.interface';
import type { MemberStay } from '../../src/common/common.interface';
import type { MergedFact, OutcomeEvent, OutcomeFacts } from '../../src/outcomes/outcomes.interface';
import { OutcomeFiguresUtils } from '../../src/outcomes/utils/outcome-figures.utils';
import type { SpendRow, TicketRunFact } from '../../src/runs/views/views.interface';

// OutcomeFiguresUtils (D149): the ledger of a started ticket and a planned one — the shared planner
// left out —; a period's figures, its split by agent, its medians, per ticket; an empty bucket's
// nulls, never 0; the groups a fact counts in, once each, a member of no stay in none; only the
// scope's members' facts kept.

const figures = new OutcomeFiguresUtils();

const MERGED_AT = new Date('2026-11-17T12:00:00Z');
const STARTED_AT = new Date('2026-11-17T11:00:00Z');

// The plan a merged ticket came from, and its ticket there: both null for one of no plan.
interface PlanLink {
  planId: string | null;
  planTicketId: string | null;
}

// A merged ticket of a member, placed on Tuesday of the current period.
const merged = (key: string, ownerId: string, link: PlanLink): MergedBuilderTicket => ({
  key,
  ownerId,
  startedAt: STARTED_AT,
  mergedAt: MERGED_AT,
  planId: link.planId,
  planTicketId: link.planTicketId,
  period: 'current',
  bucket: '2026-11-17',
});

// A ticket started with a plan of its own, and one of a plan of Plans.
const STARTED = merged('ACME-1', 'm1', { planId: 'plan-own', planTicketId: null });
const PLANNED = merged('ACME-2', 'm2', { planId: null, planTicketId: 'pt-shared-2' });

// What a session is linked to: a plan, a ticket of a plan and that plan, a ticket it followed up.
interface RunLink {
  planId?: string;
  planTicketId?: string;
  planTicketPlanId?: string;
  followUpKey?: string;
}

const run = (costUsd: number, link: RunLink): TicketRunFact => ({
  costUsd,
  planId: link.planId ?? null,
  planTicketId: link.planTicketId ?? null,
  planTicketPlanId: link.planTicketPlanId ?? null,
  followUpKey: link.followUpKey ?? null,
});

const RUNS: TicketRunFact[] = [
  run(10, { planId: 'plan-own' }), // the started ticket's planner
  run(2, { planId: 'plan-own' }), // its publisher
  run(20, { planTicketId: 'pt-own-1', planTicketPlanId: 'plan-own' }), // its resolver, on T1
  run(5, { followUpKey: 'ACME-1' }), // a review
  run(4, { followUpKey: 'ACME-1' }), // a fix of the build
  run(30, { planId: 'plan-shared' }), // the planner of the plan of Plans, shared
  run(15, { planTicketId: 'pt-shared-2', planTicketPlanId: 'plan-shared' }), // the planned's resolver
  run(3, { followUpKey: 'ACME-2' }),
  run(99, { followUpKey: 'ACME-9' }), // a ticket not merged
];

describe('What each merged ticket cost over its whole life', () => {
  test('Given a started ticket and a planned one, when their ledger is read, then each counts its own sessions and follow-ups, never the shared planner of a plan of Plans, and its human actions', () => {
    const ledger = figures.ledgerOf([STARTED, PLANNED], RUNS, new Map([['ACME-1', 3]]));

    expect(Object.fromEntries(ledger)).toEqual({
      'ACME-1': { costUsd: 41, followUps: 2, humanActions: 3 },
      'ACME-2': { costUsd: 18, followUps: 1, humanActions: 0 },
    });
    expect(figures.refsOf([STARTED, PLANNED])).toEqual({
      planIds: ['plan-own'],
      planTicketIds: ['pt-shared-2'],
      keys: ['ACME-1', 'ACME-2'],
    });
  });
});

const spend = (
  group: string,
  bucket: string | null,
  agent: SpendRow['agent'],
  costUsd: number,
  interrupted = 0,
): SpendRow => ({ group, period: 'current', bucket, agent, costUsd, sessions: 1, interrupted });

// An event of a member on Tuesday, or at another instant.
const event = <T>(memberId: string, value: T, at = MERGED_AT): OutcomeEvent<T> => ({
  memberId,
  at,
  period: 'current',
  bucket: '2026-11-17',
  value,
});

const fact = (costUsd: number, toMergeMs: number): MergedFact => ({
  ledger: { costUsd, followUps: 1, humanActions: 2 },
  toMergeMs,
});

const always = (group: string, memberId: string): MemberStay => ({
  group,
  memberId,
  from: null,
  to: null,
});

describe('The figures of a cell', () => {
  const facts: OutcomeFacts = {
    spend: [
      spend('total', '2026-11-17', 'resolver', 30, 1),
      spend('total', '2026-11-17', 'planner', 10),
      spend('total', null, 'resolver', 30, 1),
      spend('total', null, 'planner', 10),
    ],
    merged: [
      event('m1', fact(20, 1_000)),
      event('m1', fact(40, 3_000)),
      event('m1', fact(30, 5_000)),
    ],
    pullRequests: [event('m1', null)],
    waits: [event('m1', 60_000), event('m1', 120_000)],
  };
  const cells = figures.cellsOf([always('total', 'm1')], facts);

  test("Given a period's facts, when its total is read, then the volume, the split by agent, the medians and the figures per ticket follow", () => {
    expect(figures.figuresOf(cells, 'total', 'current', null)).toEqual({
      spentUsd: 40,
      spentOnMergedUsd: 90,
      spentByAgent: [
        { agent: 'triage', spentUsd: 0 },
        { agent: 'resolver', spentUsd: 30 },
        { agent: 'planner', spentUsd: 10 },
        { agent: 'publisher', spentUsd: 0 },
      ],
      sessions: 2,
      merged: 3,
      pullRequestsMerged: 1,
      timeToMergeMedianMs: 3_000,
      costPerMergedTicketUsd: 30,
      followUpsPerTicket: 1,
      humanActionsPerTicket: 2,
      interruptedSessions: 1,
      runnerWaitMedianMs: 90_000,
    });
    expect(figures.figuresOf(cells, 'total', 'current', '2026-11-17').merged).toBe(3);
  });

  test('Given a bucket where nothing happened, when it is read, then it counts zero, and a figure per ticket or a median is null, never 0', () => {
    expect(figures.figuresOf(cells, 'total', 'current', '2026-11-18')).toMatchObject({
      spentUsd: 0,
      merged: 0,
      timeToMergeMedianMs: null,
      costPerMergedTicketUsd: null,
      runnerWaitMedianMs: null,
    });
  });
});

describe('The groups a fact counts in', () => {
  const left = new Date('2026-11-16T10:00:00Z');
  const stays: MemberStay[] = [
    { group: 'total', memberId: 'm1', from: null, to: left },
    { group: 'team-core', memberId: 'm1', from: null, to: left },
    // Two stays of one group holding the same instant (two teams a team admin administers).
    { group: 'total', memberId: 'm2', from: null, to: null },
    { group: 'total', memberId: 'm2', from: new Date('2026-01-01T00:00:00Z'), to: null },
  ];
  const facts: OutcomeFacts = {
    spend: [],
    merged: [
      event('m1', fact(10, 1), new Date('2026-11-16T09:00:00Z')),
      event('m1', fact(10, 1), MERGED_AT),
      event('m2', fact(10, 1)),
      event('m3', fact(10, 1)),
    ],
    pullRequests: [],
    waits: [],
  };
  const cells = figures.cellsOf(stays, facts);

  test("Given members' stays, when facts are placed, then each counts in the groups its member was in at its instant, once each; a member of no stay counts nowhere", () => {
    expect(figures.figuresOf(cells, 'total', 'current', null).merged).toBe(2);
    expect(figures.figuresOf(cells, 'team-core', 'current', null).merged).toBe(1);
  });

  test("Given a scope's stays, when facts of other members are offered, then only its members' are kept", () => {
    expect(
      figures.ofScope([STARTED, PLANNED], [always('total', 'm2')]).map((ticket) => ticket.key),
    ).toEqual(['ACME-2']);
  });
});
