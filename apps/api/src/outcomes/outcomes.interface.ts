import type { MemberStay, PeriodWindow } from '../common/common.interface';
import type { PeriodName } from '../common/common.types';
import type { CurrentMember } from '../members/members.interface';
import type { SpendRow } from '../runs/views/views.interface';
import type { TeamStayRecord } from '../teams/teams.interface';
import type { OutcomeScopeKind, OutcomeSubjectView } from './outcomes.types';
import type { OwnerView } from '../tenancy/tenancy.types';
import type { TeamView } from '../teams/teams.types';

// What decides who reads which Outcomes: the viewer, the scope asked, the organization's teams
// with their members of today, every stay in them, and the tenant's members by name — a person's own
// tenant has no team, and its owner alone.
export interface OutcomeAccessFacts {
  viewer: CurrentMember;
  kind: OutcomeScopeKind;
  id: string | null;
  teams: TeamView[];
  stays: TeamStayRecord[];
  members: OwnerView[];
}

// Who the figures are of, once the access held: the subject, the stays its own figures count
// (TOTAL_GROUP) and each row's (its id as the group), and the rows of its breakdown.
export interface OutcomeScope {
  subject: OutcomeSubjectView;
  stays: MemberStay[];
  rows: OutcomeSubjectView[];
}

// The days of the window as the view names them: each period's first and last days, and the first
// day of each bucket of each.
export interface OutcomeDays {
  window: PeriodWindow;
  current: OutcomeSpan;
  previous: OutcomeSpan;
}

export interface OutcomeSpan {
  from: string;
  to: string;
  starts: string[];
}

// Something that happened to a member at an instant, in a period and a bucket: a ticket merged, a
// pull request merged, a wait that began.
export interface OutcomeEvent<T> {
  memberId: string;
  at: Date;
  period: PeriodName;
  bucket: string;
  value: T;
}

// What one merged ticket cost over its whole life: its sessions' cost, its follow-up
// sessions and the human actions they asked.
export interface TicketLedgerEntry {
  costUsd: number;
  followUps: number;
  humanActions: number;
}

// The merged ticket a fact counts: its ledger and its time to merge.
export interface MergedFact {
  ledger: TicketLedgerEntry;
  toMergeMs: number;
}

// The facts the figures are computed from, as the owning modules answered them.
export interface OutcomeFacts {
  spend: SpendRow[];
  merged: OutcomeEvent<MergedFact>[];
  pullRequests: OutcomeEvent<null>[];
  waits: OutcomeEvent<number>[];
}

// Each fact in the cells it counts in, by group, period and bucket — or the period's total.
export interface OutcomeCells {
  spend: Map<string, SpendRow[]>;
  merged: Map<string, OutcomeEvent<MergedFact>[]>;
  pullRequests: Map<string, OutcomeEvent<null>[]>;
  waits: Map<string, OutcomeEvent<number>[]>;
}

// What the view is assembled from.
export interface OutcomeParts {
  scope: OutcomeScope;
  days: OutcomeDays;
  facts: OutcomeFacts;
  runnerWaitSince: Date | null;
  historyFrom: string;
}
