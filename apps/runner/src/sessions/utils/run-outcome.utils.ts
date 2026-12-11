import { Injectable } from '@nestjs/common';
import { MoneyUtils } from '../../common/utils/money.utils';
import { RUN_ENDINGS } from '../../protocol/runs/runs.constants';
import type {
  FailureFacts,
  RunFailure,
  RunnerResult,
  StatusFacts,
  SummaryFacts,
} from '../../protocol/runs/runs.interface';
import type { ResultEvent, RunStatus, StopReason } from '../../protocol/runs/runs.types';
import { MINUTE_MS } from '../../common/common.constants';

// The word of the last line of a run's log.
const OUTCOME_WORDS: Record<RunStatus, string> = {
  succeeded: 'Finished',
  cancelled: 'Cancelled',
  failed: 'Failed',
  queued: 'Failed',
  running: 'Failed',
};

// Why a stopped process failed, by what stopped it: its words, and their kind (D159).
const STOPPED: Record<
  NonNullable<StopReason>,
  (
    facts: Pick<
      FailureFacts,
      'timeoutMs' | 'unknownServers' | 'missingServers' | 'missingServersHelp'
    >,
  ) => RunFailure
> = {
  cancelled: () => ({ message: RUN_ENDINGS.cancelled, kind: 'cancelled' }),
  timeout: ({ timeoutMs }) => ({
    message: `Stopped after ${timeoutMs / MINUTE_MS} minutes: the timeout of the actor`,
    kind: 'timeout',
  }),
  unknown_servers: ({ unknownServers }) => ({
    message: `The harness loaded MCP servers this session is not given, and starting it again did not hide them: ${unknownServers.join(', ')}`,
    kind: 'unknown_servers',
  }),
  // Never started again: no start loads a server its harness does not (D182).
  servers_missing: ({ missingServers, missingServersHelp }) => ({
    message: `MCP servers this session is given did not load, so it was stopped before its agent worked: ${missingServers.join(', ')}. ${missingServersHelp}`,
    kind: 'servers_missing',
  }),
  shutdown: () => ({ message: RUN_ENDINGS.runnerStopped, kind: 'interrupted' }),
};

// How a run ended, from what its process did and what its agent answered.
@Injectable()
export class RunOutcomeUtils {
  constructor(private readonly money: MoneyUtils) {}

  // Why the run failed before its agent could decide: stopped, not started, or ended without a result.
  failureOf(facts: FailureFacts): RunFailure | null {
    const { stopReason, exit, hasResult, lastStderr } = facts;
    if (stopReason) {
      return STOPPED[stopReason](facts);
    }
    if (exit.error) {
      return {
        message: `The harness did not start: ${exit.error.message}`,
        kind: 'harness_missing',
      };
    }
    return hasResult
      ? null
      : {
          message: `The harness exited with code ${exit.code ?? '?'} without a result${lastStderr ? `: ${lastStderr}` : ''}`,
          kind: 'no_result',
        };
  }

  // A job that failed once something stopped it, before its harness ran — its checkout, the wait for
  // its machine's confirmation, its command secrets —: it ends as its stop says (cancelled,
  // interrupted), never as a job its Runner refused. Null when nothing stopped it.
  stoppedResultOf(stopReason: StopReason, timeoutMs: number): RunnerResult | null {
    return (
      [stopReason]
        .filter((reason): reason is NonNullable<StopReason> => reason !== null)
        .map((reason): RunnerResult => {
          const failure = STOPPED[reason]({
            timeoutMs,
            unknownServers: [],
            missingServers: [],
            missingServersHelp: '',
          });
          return {
            result: null,
            failure: failure.message,
            failureKind: failure.kind,
            sessionId: null,
            sandbox: null,
          };
        })
        .at(0) ?? null
    );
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
