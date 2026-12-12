import type {
  OutcomeFiguresView,
  OutcomePeriodView,
  OutcomeRowView,
  OutcomesView,
} from '@tillerly/contracts/outcomes/outcomes.types';

// Outcomes as the API answers them (D149), typed by the contract. Imported by the tests only.

// Outcomes as the API answers them (D149), typed by the contract: the figures of a period or a
// bucket, and a whole view of the periods given.
//
// The figures of a period or a bucket: what is given, nothing else.
export const figuresOf = ({
  spentUsd = 0,
  merged = 0,
  costPerMergedTicketUsd = null,
  sessions = 0,
}: {
  spentUsd?: number;
  merged?: number;
  costPerMergedTicketUsd?: number | null;
  sessions?: number;
}): OutcomeFiguresView => ({
  spentUsd,
  spentOnMergedUsd: 0,
  spentByAgent: [
    { agent: 'triage', spentUsd: 0 },
    { agent: 'resolver', spentUsd },
    { agent: 'planner', spentUsd: 0 },
    { agent: 'publisher', spentUsd: 0 },
  ],
  sessions,
  merged,
  pullRequestsMerged: merged,
  timeToMergeMedianMs: null,
  costPerMergedTicketUsd,
  followUpsPerTicket: null,
  humanActionsPerTicket: null,
  interruptedSessions: 0,
  runnerWaitMedianMs: null,
});

const periodOf = (from: string, to: string, totals: OutcomeFiguresView): OutcomePeriodView => ({
  from,
  to,
  totals,
  series: [
    { start: from, figures: totals },
    { start: to, figures: figuresOf({}) },
  ],
});

// Ada's two days, 18 and 19 November 2026, beside the two before: more spent, a cheaper ticket.
export const outcomesView = ({
  subject = { kind: 'member', id: 'member-ada', name: 'Ada' },
  current = figuresOf({ spentUsd: 80, merged: 4, costPerMergedTicketUsd: 20, sessions: 5 }),
  breakdown = [],
  runnerWaitSince = null,
}: {
  subject?: OutcomesView['subject'];
  current?: OutcomeFiguresView;
  breakdown?: OutcomeRowView[];
  runnerWaitSince?: string | null;
} = {}): OutcomesView => ({
  subject,
  bucket: 'day',
  tz: 'Europe/Rome',
  current: periodOf('2026-11-18', '2026-11-19', current),
  previous: periodOf(
    '2026-11-16',
    '2026-11-17',
    figuresOf({ spentUsd: 50, merged: 2, costPerMergedTicketUsd: 25, sessions: 3 }),
  ),
  breakdown,
  runnerWaitSince,
  historyFrom: '2026-01-05',
});
