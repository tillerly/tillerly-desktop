// The expired logs of an organization, as one batch of the log retention deletes them (D119): the runs
// finished before `finishedBefore` whose log is still there, at most `limit` of them, marked deleted
// `at`.
export interface ExpiredLogs {
  tenantId: string;
  finishedBefore: Date;
  at: Date;
  limit: number;
}
