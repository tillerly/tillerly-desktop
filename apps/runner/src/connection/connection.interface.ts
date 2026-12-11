import type { RunJob } from '../protocol/runs/runs.interface';

// A job the Runner read whole: it is taken.
export interface JobRead {
  outcome: 'read';
  job: RunJob;
}

// A job the Runner could not read whole (D137): refused by its run, with why — the paths of what
// it could not read, never their values: a job carries credentials.
export interface JobUnread {
  outcome: 'unread';
  runId: string;
  reason: string;
}

// An ask of a page the Runner heard on its stream (D175): when the API asked it, by its clock, and the
// tenant whose page asked it (null from an older API) — both carried back by the answer.
export interface HeardAsk {
  askedAt: Date;
  tenantId: string | null;
}
