import { Injectable } from '@nestjs/common';
import { MoneyUtils } from '../../common/utils/money.utils';
import { RUN_ENDINGS } from '@tillerly/runner/protocol/runs/runs.constants';
import type { RefusedFolder } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import { JobNotStarted } from '../remote-runner/remote-runner.errors';
import type { StatusFacts, SummaryFacts } from '@tillerly/runner/protocol/runs/runs.interface';
import type {
  ResultEvent,
  RunFailureKind,
  RunStatus,
} from '@tillerly/runner/protocol/runs/runs.types';

// The word of the last line of a run's log.
const OUTCOME_WORDS: Record<RunStatus, string> = {
  succeeded: 'Finished',
  cancelled: 'Cancelled',
  failed: 'Failed',
  queued: 'Failed',
  running: 'Failed',
};

// How a run ended, from what its process did and what its agent answered.
@Injectable()
export class RunOutcomeUtils {
  // A run's failure kind, by how it ended (D159): one that failed with none is other — its agent's own
  // error, or a Runner older than D159 —, a cancel's is cancelled, a run that succeeded has none.
  private readonly failureKinds: Readonly<
    Record<RunStatus, (kind: RunFailureKind | null) => RunFailureKind | null>
  > = {
    succeeded: () => null,
    queued: () => null,
    running: () => null,
    cancelled: (kind) => kind ?? 'cancelled',
    failed: (kind) => kind ?? 'other',
  };

  constructor(private readonly money: MoneyUtils) {}

  failureKindOf(status: RunStatus, kind: RunFailureKind | null): RunFailureKind | null {
    return this.failureKinds[status](kind);
  }

  // The folders a session that could not start was refused, when its Runner named any (D206).
  refusedFoldersOf(failure: unknown): readonly RefusedFolder[] {
    return failure instanceof JobNotStarted ? failure.refusedFolders : [];
  }

  // The agent itself reported an error.
  resultErrorOf(result: ResultEvent | null): string | null {
    return result?.isError
      ? `The agent ended with an error${result.subtype && result.subtype !== 'success' ? ` (${result.subtype})` : ''}`
      : null;
  }

  statusOf({ failure, error }: StatusFacts): RunStatus {
    return failure === RUN_ENDINGS.cancelled ? 'cancelled' : error ? 'failed' : 'succeeded';
  }

  // "■ Finished in 3m 20s · 12 turns · $0.43 · denied: WebFetch"
  summaryLine({ status, durationMs, result, costUsd }: SummaryFacts): string {
    const turns = result?.numTurns === undefined ? '' : ` · ${result.numTurns} turns`;
    const denials =
      result && result.permissionDenials.length > 0
        ? ` · denied: ${result.permissionDenials.join(', ')}`
        : '';
    return `■ ${OUTCOME_WORDS[status]} in ${this.formatDuration(durationMs)}${turns}${this.costLine(costUsd)}${denials}`;
  }

  formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  }

  // The cost in dollars, as the harness reports it (D112); nothing when it reported none.
  private costLine(costUsd: number | null): string {
    return costUsd === null ? '' : ` · ${this.money.dollars(costUsd)}`;
  }
}
