import { HOUR_MS } from '../../common/common.constants';

// How often the expired logs are deleted (D119): a log goes at most an hour after its date, and a
// shortened retention is applied within the hour, as Settings › Organization says.
export const RUN_LOG_RETENTION_MS = HOUR_MS;

// The runs whose logs one statement deletes: a batch, so that no transaction holds thousands of runs'
// lines at once; the next batch follows until none is left.
export const LOG_RETENTION_BATCH = 500;

// The loop's name: its @Interval's, first in each of its lines.
export const RUN_LOG_RETENTION = 'run-log-retention';
