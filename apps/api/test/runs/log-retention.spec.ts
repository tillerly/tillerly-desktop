import { describe, expect, test } from 'vitest';
import { DAY_MS } from '../../src/common/common.constants';
import { LOG_RETENTION_BATCH } from '../../src/runs/retention/retention.constants';
import { LogRetentionUtils } from '../../src/runs/retention/utils/log-retention.utils';

// `LogRetentionUtils` (D119): the date before which a run's log has expired, a batch at a time,
// marked now; a run finished a minute less than the retention ago not expired.
const utils = new LogRetentionUtils();
const now = new Date('2026-11-30T10:00:00.000Z');

describe('The expired logs of an organization (D119)', () => {
  test('Given a retention of 30 days, then the logs expired are those of the runs finished 30 days before now, a batch at a time, marked now', () => {
    expect(utils.expiredOf({ tenantId: 'acme', logRetentionDays: 30 }, now)).toEqual({
      tenantId: 'acme',
      finishedBefore: new Date(now.getTime() - 30 * DAY_MS),
      at: now,
      limit: LOG_RETENTION_BATCH,
    });
  });

  test('Given a retention of 1 day, then a run finished a day and a minute ago has expired, one finished a minute less than a day ago has not', () => {
    const { finishedBefore } = utils.expiredOf({ tenantId: 'acme', logRetentionDays: 1 }, now);

    expect(finishedBefore.toISOString()).toBe('2026-11-29T10:00:00.000Z');
  });
});
