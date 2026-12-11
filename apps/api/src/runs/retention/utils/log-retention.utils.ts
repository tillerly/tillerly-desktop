import { Injectable } from '@nestjs/common';
import { DAY_MS } from '../../../common/common.constants';
import type { LogRetention } from '../../../tenant-settings/tenant-settings.interface';
import { LOG_RETENTION_BATCH } from '../retention.constants';
import type { ExpiredLogs } from '../retention.interface';

// The expired logs of an organization (D119): those of the runs that finished more than its log
// retention ago.
@Injectable()
export class LogRetentionUtils {
  expiredOf({ tenantId, logRetentionDays }: LogRetention, now: Date): ExpiredLogs {
    return {
      tenantId,
      finishedBefore: new Date(now.getTime() - logRetentionDays * DAY_MS),
      at: now,
      limit: LOG_RETENTION_BATCH,
    };
  }
}
