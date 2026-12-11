import { Injectable } from '@nestjs/common';
import type { MergedBuilderTicket } from '../../builder/builder.interface';
import type { MemberStay } from '../../common/common.interface';
import type { PeriodName } from '../../common/common.types';
import type {
  BuilderTicketRunRefs,
  SpendRow,
  TicketRunFact,
} from '../../runs/views/views.interface';
import { OUTCOME_AGENTS } from '../outcomes.constants';
import type {
  OutcomeCells,
  OutcomeEvent,
  OutcomeFacts,
  TicketLedgerEntry,
} from '../outcomes.interface';
import type { OutcomeFiguresView } from '../outcomes.types';

// The figures of Outcomes (D149): what each merged ticket cost over its whole life, which
// groups a fact counts in — the stays of its member at its instant —, and from the
// facts of a group's period or bucket, the volume and the guardrails.
@Injectable()
export class OutcomeFiguresUtils {
  // What links the sessions to the merged tickets: their own plans, the planned tickets they are and
  // their keys.
  refsOf(merged: readonly MergedBuilderTicket[]): BuilderTicketRunRefs {
    return {
      planIds: this.present(merged.map((ticket) => ticket.planId)),
      planTicketIds: this.present(merged.map((ticket) => ticket.planTicketId)),
      keys: merged.map((ticket) => ticket.key),
    };
  }

  // Each merged ticket's whole life, by its key: the sessions of its own plan (its planner's and
  // publisher's, and its resolver's on that plan's ticket), of the planned ticket it is — never the
  // planner of a plan of Plans, shared by its tickets —, and those following it up; and
  // the human actions of its key.
  ledgerOf(
    merged: readonly MergedBuilderTicket[],
    runs: readonly TicketRunFact[],
    humanActions: ReadonlyMap<string, number>,
  ): Map<string, TicketLedgerEntry> {
    const keyOf = this.keyFinder(merged);
    const keyed = runs.map((run) => ({ run, key: keyOf(run) }));
    return new Map(
      merged.map((ticket) => {
        const own = keyed.filter(({ key }) => key === ticket.key).map(({ run }) => run);
        const entry: TicketLedgerEntry = {
          costUsd: this.sum(own.map((run) => run.costUsd ?? 0)),
          followUps: own.filter((run) => run.followUpKey !== null).length,
          humanActions: humanActions.get(ticket.key) ?? 0,
        };
        return [ticket.key, entry];
      }),
    );
  }

  // The facts of members the scope counts: a fact of a member it has no stay of is left out.
  ofScope<T extends { ownerId: string }>(facts: readonly T[], stays: readonly MemberStay[]): T[] {
    const members = new Set(stays.map((stay) => stay.memberId));
    return facts.filter((fact) => members.has(fact.ownerId));
  }

  // Each fact in each cell it counts in: every group its member was in at its instant — once per
  // group, though two stays of the group hold it —, in its period's bucket and in its period's total.
  cellsOf(stays: readonly MemberStay[], facts: OutcomeFacts): OutcomeCells {
    return {
      spend: this.spendCells(facts.spend),
      merged: this.eventCells(stays, facts.merged),
      pullRequests: this.eventCells(stays, facts.pullRequests),
      waits: this.eventCells(stays, facts.waits),
    };
  }

  // The figures of a group's period, or of one of its buckets.
  figuresOf(
    cells: OutcomeCells,
    group: string,
    period: PeriodName,
    bucket: string | null,
  ): OutcomeFiguresView {
    const key = this.keyOf(group, period, bucket);
    const spend = cells.spend.get(key) ?? [];
    const merged = (cells.merged.get(key) ?? []).map((event) => event.value);
    const ledgers = merged.map((fact) => fact.ledger);
    const perTicket = (pick: (entry: TicketLedgerEntry) => number): number | null =>
      ledgers.length === 0 ? null : this.sum(ledgers.map(pick)) / ledgers.length;
    return {
      spentUsd: this.sum(spend.map((row) => row.costUsd)),
      spentOnMergedUsd: this.sum(ledgers.map((entry) => entry.costUsd)),
      spentByAgent: OUTCOME_AGENTS.map((agent) => ({
        agent,
        spentUsd: this.sum(spend.filter((row) => row.agent === agent).map((row) => row.costUsd)),
      })),
      sessions: this.sum(spend.map((row) => row.sessions)),
      merged: merged.length,
      pullRequestsMerged: (cells.pullRequests.get(key) ?? []).length,
      timeToMergeMedianMs: this.median(merged.map((fact) => fact.toMergeMs)),
      costPerMergedTicketUsd: perTicket((entry) => entry.costUsd),
      followUpsPerTicket: perTicket((entry) => entry.followUps),
      humanActionsPerTicket: perTicket((entry) => entry.humanActions),
      interruptedSessions: this.sum(spend.map((row) => row.interrupted)),
      runnerWaitMedianMs: this.median((cells.waits.get(key) ?? []).map((event) => event.value)),
    };
  }

  // PostgreSQL grouped the spend already: a row with a bucket is that bucket's, one without is its
  // period's total.
  private spendCells(rows: readonly SpendRow[]): Map<string, SpendRow[]> {
    const cells = new Map<string, SpendRow[]>();
    rows.forEach((row) => this.add(cells, this.keyOf(row.group, row.period, row.bucket), row));
    return cells;
  }

  private eventCells<T>(
    stays: readonly MemberStay[],
    events: readonly OutcomeEvent<T>[],
  ): Map<string, OutcomeEvent<T>[]> {
    const groupsOf = this.groupFinder(stays);
    const cells = new Map<string, OutcomeEvent<T>[]>();
    events.forEach((event) =>
      groupsOf(event.memberId, event.at).forEach((group) => {
        this.add(cells, this.keyOf(group, event.period, event.bucket), event);
        this.add(cells, this.keyOf(group, event.period, null), event);
      }),
    );
    return cells;
  }

  // The groups a member's stays put an instant in, each once.
  private groupFinder(stays: readonly MemberStay[]): (memberId: string, at: Date) => string[] {
    const byMember = new Map<string, MemberStay[]>();
    stays.forEach((stay) => this.add(byMember, stay.memberId, stay));
    return (memberId, at) =>
      Array.from(
        new Set(
          (byMember.get(memberId) ?? [])
            .filter((stay) => (stay.from ?? at) <= at && (stay.to === null || at < stay.to))
            .map((stay) => stay.group),
        ),
      );
  }

  private keyOf(group: string, period: PeriodName, bucket: string | null): string {
    return `${group}|${period}|${bucket ?? ''}`;
  }

  private add<T>(cells: Map<string, T[]>, key: string, value: T): void {
    const cell = cells.get(key) ?? [];
    cell.push(value);
    cells.set(key, cell);
  }

  // The key of the merged ticket a session is of, the first link that finds one; null for a session of
  // none of them.
  private keyFinder(merged: readonly MergedBuilderTicket[]): (run: TicketRunFact) => string | null {
    const byPlan = new Map(merged.map((ticket) => [ticket.planId ?? '', ticket.key]));
    const byPlanTicket = new Map(merged.map((ticket) => [ticket.planTicketId ?? '', ticket.key]));
    const keys = new Set(merged.map((ticket) => ticket.key));
    byPlan.delete('');
    byPlanTicket.delete('');
    return (run) =>
      [
        byPlan.get(run.planId ?? ''),
        byPlan.get(run.planTicketPlanId ?? ''),
        byPlanTicket.get(run.planTicketId ?? ''),
        keys.has(run.followUpKey ?? '') ? (run.followUpKey ?? undefined) : undefined,
      ].find((key) => key !== undefined) ?? null;
  }

  // The middle value, or the mean of the two middle ones — the same one twice for an odd count; null
  // for none.
  private median(values: readonly number[]): number | null {
    const sorted = Array.from(values).sort((a, b) => a - b);
    const last = sorted.length - 1;
    return sorted.length === 0
      ? null
      : (sorted[Math.floor(last / 2)] + sorted[Math.ceil(last / 2)]) / 2;
  }

  private sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
  }

  private present(values: readonly (string | null)[]): string[] {
    return values.filter((value): value is string => value !== null);
  }
}
