// A tenant's log retention, as the log retention's loop reads it (run-log-retention).
export interface LogRetention {
  tenantId: string;
  logRetentionDays: number;
}
