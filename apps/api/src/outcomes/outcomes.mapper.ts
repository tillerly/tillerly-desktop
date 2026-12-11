import { Injectable } from '@nestjs/common';
import type { MergedBuilderTicket } from '../builder/builder.interface';
import type { RunWaitAt, TicketMergeAt } from '../domain-events/domain-events.interface';
import type { RunSpan } from '../runs/views/views.interface';
import { TOTAL_GROUP } from './outcomes.constants';
import type {
  MergedFact,
  OutcomeCells,
  OutcomeEvent,
  OutcomeParts,
  OutcomeSpan,
  TicketLedgerEntry,
} from './outcomes.interface';
import type { PeriodName } from '../common/common.types';
import { OutcomeFiguresUtils } from './utils/outcome-figures.utils';
import type { OutcomePeriodView, OutcomesView } from './outcomes.types';

// Outcomes as the dashboard reads them (D149): the facts the owning modules answered, reshaped
// as events of a member at an instant; then each period's totals and points, and the breakdown's rows
// over the period asked, the one that spent most first.
@Injectable()
export class OutcomesMapper {
  constructor(private readonly figures: OutcomeFiguresUtils) {}

  // A merged ticket counts for its owner now, with its ledger and its time to merge.
  toMergedEvents(
    merged: readonly MergedBuilderTicket[],
    ledger: ReadonlyMap<string, TicketLedgerEntry>,
  ): OutcomeEvent<MergedFact>[] {
    return merged.map((ticket) => ({
      memberId: ticket.ownerId,
      at: ticket.mergedAt,
      period: ticket.period,
      bucket: ticket.bucket,
      value: {
        ledger: ledger.get(ticket.key) ?? { costUsd: 0, followUps: 0, humanActions: 0 },
        toMergeMs: ticket.mergedAt.getTime() - ticket.startedAt.getTime(),
      },
    }));
  }

  // A pull request merged counts for its ticket's owner now; one whose ticket is gone, for no one.
  toPullRequestEvents(
    merges: readonly TicketMergeAt[],
    owners: ReadonlyMap<string, string>,
  ): OutcomeEvent<null>[] {
    return merges.flatMap((merge) => {
      const owner = owners.get(merge.ticketId);
      return owner === undefined
        ? []
        : [
            {
              memberId: owner,
              at: merge.at,
              period: merge.period,
              bucket: merge.bucket,
              value: null,
            },
          ];
    });
  }

  // A wait counts for its run's member, from its first block to the run's next block of another code,
  // else its start, else its end (D150); a run still waiting is not counted yet.
  toWaitEvents(waits: readonly RunWaitAt[], spans: readonly RunSpan[]): OutcomeEvent<number>[] {
    const runs = new Map(spans.map((span) => [span.id, span]));
    return waits.flatMap((wait) => {
      const run = runs.get(wait.runId);
      const end = wait.otherAt ?? run?.startedAt ?? run?.finishedAt ?? null;
      return run === undefined || end === null
        ? []
        : [
            {
              memberId: run.memberId,
              at: wait.at,
              period: wait.period,
              bucket: wait.bucket,
              value: end.getTime() - wait.at.getTime(),
            },
          ];
    });
  }

  toView({ scope, days, facts, runnerWaitSince, historyFrom }: OutcomeParts): OutcomesView {
    const cells = this.figures.cellsOf(scope.stays, facts);
    return {
      subject: scope.subject,
      bucket: days.window.bucket,
      tz: days.window.tz,
      current: this.periodOf(cells, 'current', days.current),
      previous: this.periodOf(cells, 'previous', days.previous),
      breakdown: scope.rows
        .map((subject) => ({
          subject,
          figures: this.figures.figuresOf(cells, subject.id, 'current', null),
        }))
        .sort((a, b) => b.figures.spentUsd - a.figures.spentUsd),
      runnerWaitSince: runnerWaitSince?.toISOString() ?? null,
      historyFrom,
    };
  }

  private periodOf(cells: OutcomeCells, period: PeriodName, span: OutcomeSpan): OutcomePeriodView {
    return {
      from: span.from,
      to: span.to,
      totals: this.figures.figuresOf(cells, TOTAL_GROUP, period, null),
      series: span.starts.map((start) => ({
        start,
        figures: this.figures.figuresOf(cells, TOTAL_GROUP, period, start),
      })),
    };
  }
}
