// The bounds of a log retention, in days (D119): what the database's CHECK holds, and what the form of
// Settings › Organization offers within them. The default, 30 days, is the column's.
export const MIN_LOG_RETENTION_DAYS = 1;
export const MAX_LOG_RETENTION_DAYS = 365;

// The log retentions Settings › Organization offers; the API takes any number within the bounds.
export const LOG_RETENTION_CHOICES = [1, 7, 14, 30, 60, 90, 180, 365] as const;
