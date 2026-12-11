import type { DomainError } from '../common/domain-error';
import type { ScheduleChange } from '../triage-schedules/triage-schedules.interface';
import type { ConnectionWrite } from './projects.interface';

// What the projects module reads alone, never the dashboard: interfaces that carry a domain error
// class, which no contract may import (D177). They stay out of projects.interface.ts, which
// @tillerly/contracts exports.

// What a source of the member's projects refuses of a scan and of an import.
export interface SourceRefusals {
  scan: () => DomainError | null;
  import: () => DomainError | null;
}

export interface ProjectChange {
  enabled?: boolean;
  // The base branch its member chose; null follows the one detected again (D120).
  chosenBaseBranch?: string | null;
  connections: ConnectionWrite[];
  triage?: ScheduleChange;
  // The member whose triage schedule the change sets (D39).
  memberId: string;
  followComments?: boolean;
  // Refused inside the write, rolled back with it, when a triage is left on without logs.
  triageWithoutLogs: DomainError;
}
