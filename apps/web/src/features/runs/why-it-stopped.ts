import type { RunFailureKind } from '@tillerly/runner/protocol/runs/runs.types';
import type { ParseKeys } from 'i18next';

// Why a failed session stopped, in a sentence by its kind (D159): its Runner's own words
// are the run's failure, said at the top of its page.
export const STOP_FAILURE: Record<RunFailureKind, ParseKeys<'runs'>> = {
  cancelled: 'stop.failure.cancelled',
  timeout: 'stop.failure.timeout',
  unknown_servers: 'stop.failure.unknown_servers',
  servers_missing: 'stop.failure.servers_missing',
  interrupted: 'stop.failure.interrupted',
  harness_missing: 'stop.failure.harness_missing',
  no_result: 'stop.failure.no_result',
  job_refused: 'stop.failure.job_refused',
  other: 'stop.failure.other',
};
